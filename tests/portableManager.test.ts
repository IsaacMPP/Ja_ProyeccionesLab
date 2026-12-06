// =============================================================================
// Tests: Portable Mode Detection, Internal Folder Auto-Creation & Auto-Sync
// =============================================================================

import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { JaProyeccionesDatabase } from '../src/main/database';
import {
  ensurePortableFolders,
  resolvePortableLayout,
  syncPortableFolders,
  syncPortableFoldersAsync,
} from '../src/main/portableManager';
import { DEFAULT_BIBLE_STYLE } from '../src/shared/utils';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const d of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe('Portable Manager — Carpetas internas automáticas y sincronización', () => {
  it('detects portable mode from PORTABLE_EXECUTABLE_DIR or sibling portable.flag', () => {
    const portableDir = makeTempDir('ja-portable-env-');
    const layoutEnv = resolvePortableLayout({
      execPath: 'C:/tmp/extracted/JA Proyecciones Lab.exe',
      defaultUserData: 'C:/Users/test/AppData/Roaming/ja',
      env: { PORTABLE_EXECUTABLE_DIR: portableDir },
    });
    expect(layoutEnv.isPortable).toBe(true);
    expect(layoutEnv.dataRoot).toBe(path.join(portableDir, 'JA-Proyecciones-Datos'));

    const flagDir = makeTempDir('ja-portable-flag-');
    fs.writeFileSync(path.join(flagDir, 'portable.flag'), 'portable');
    const layoutFlag = resolvePortableLayout({
      execPath: path.join(flagDir, 'JA Proyecciones Lab.exe'),
      defaultUserData: 'C:/Users/test/AppData/Roaming/ja',
      env: {},
    });
    expect(layoutFlag.isPortable).toBe(true);
    expect(layoutFlag.baseDir).toBe(flagDir);
  });

  it('auto-creates all internal folders and syncs .fsb Bibles, Hymns, Cantos, Backgrounds & PDFs without duplicates', async () => {
    const baseDir = makeTempDir('ja-portable-sync-');
    const layout = resolvePortableLayout({
      execPath: path.join(baseDir, 'JA Proyecciones Lab.exe'),
      defaultUserData: baseDir,
      forcePortableBaseDir: baseDir,
    });

    ensurePortableFolders(layout);
    expect(fs.existsSync(layout.bibliasDir)).toBe(true);
    expect(fs.existsSync(layout.himnarioDir)).toBe(true);
    expect(fs.existsSync(layout.cantosDir)).toBe(true);
    expect(fs.existsSync(layout.multimediaDir)).toBe(true);
    expect(fs.existsSync(layout.fondosDir)).toBe(true);
    expect(fs.existsSync(layout.emblemasDir)).toBe(true);
    expect(fs.existsSync(layout.presentacionesDir)).toBe(true);
    expect(fs.existsSync(layout.iconosDir)).toBe(true);
    expect(fs.existsSync(path.join(layout.dataRoot, 'LEEME-CARPETAS.txt'))).toBe(true);

    // Drop sample files into internal portable folders
    const sampleFsb = JSON.stringify([
      'ntv-test',
      {
        name: 'Nueva Traducción Viviente',
        metadata: { translation: 'NTV', copyright: 'Test' },
        books: [
          {
            number: 1,
            name: 'Génesis',
            chapters: [{ number: 1, verses: [{ number: 1, text: 'En el principio creó Dios.' }] }],
          },
        ],
      },
    ]);
    fs.writeFileSync(path.join(layout.bibliasDir, 'NTV_test.fsb'), sampleFsb, 'utf-8');
    fs.writeFileSync(path.join(layout.himnarioDir, '001 Cantad alegres.mp4'), Buffer.from('mp4'));
    fs.writeFileSync(path.join(layout.cantosDir, '01 Canto JA.mp4'), Buffer.from('mp4'));
    fs.writeFileSync(path.join(layout.fondosDir, 'fondo-culto.png'), Buffer.from('png'));
    fs.writeFileSync(path.join(layout.presentacionesDir, 'sermon-sabado.pdf'), Buffer.from('%PDF'));

    const db = new JaProyeccionesDatabase({
      dbFilePath: path.join(layout.systemDir, 'ja-proyecciones-lab.sqlite'),
      managedMediaRoot: path.join(layout.systemDir, 'managed-media'),
    });
    await db.initialize();

    const firstSync = syncPortableFolders(layout, db);
    expect(firstSync.importedBiblesCount).toBe(1);
    expect(firstSync.hymnalCount).toBe(1);
    expect(firstSync.cantosCount).toBe(1);
    expect(firstSync.backgroundsAddedCount).toBe(1);
    expect(firstSync.pdfsAddedCount).toBe(1);
    expect(db.listBibleVersions()).toHaveLength(1);

    // Re-syncing is strictly idempotent (does NOT duplicate Bibles/backgrounds/PDFs!)
    const secondSync = syncPortableFolders(layout, db);
    expect(secondSync.importedBiblesCount).toBe(0);
    expect(secondSync.backgroundsAddedCount).toBe(0);
    expect(secondSync.pdfsAddedCount).toBe(0);
    expect(db.listBibleVersions()).toHaveLength(1);

    // Verify async non-blocking sync emits real progress updates & finishes cleanly
    const progressEvents: number[] = [];
    const asyncRes = await syncPortableFoldersAsync(layout, db, (p) => {
      if (p.percent !== null) progressEvents.push(p.percent);
    });
    expect(asyncRes.hymnalCount).toBe(1);
    expect(progressEvents.length).toBeGreaterThanOrEqual(4);
    expect(progressEvents[progressEvents.length - 1]).toBe(100);

    // Verify custom editable template persistence in SQLite
    const saved = db.saveCustomTemplate({
      id: 'manual-base-co-voto',
      title: 'Voto del Conquistador',
      body: 'Por la gracia de Dios...',
      ministry: 'conquistadores',
      sourcePages: [36],
      style: { ...DEFAULT_BIBLE_STYLE, plateOpacity: 0.45, backgroundType: 'image', backgroundAssetId: 'bg-1' },
    });
    expect(saved.id).toBe('manual-base-co-voto');
    expect(db.listCustomTemplates()).toHaveLength(1);
    db.deleteCustomTemplate('manual-base-co-voto');
    expect(db.listCustomTemplates()).toHaveLength(0);
  });
});
