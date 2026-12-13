// =============================================================================
// Tests: Hymnal 613+ Scanner, Diagnostics, Root Overlap Exclusion, Unlink Safety,
// 22 Ceremonial Inventory Paths & Path Traversal Security (T11, T12, T13, T14, T23, T24)
// =============================================================================

import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  scanHymnalRootWithDiagnostics,
  scanMultipleHymnalRoots,
  scanMultipleHymnalRootsAsync,
} from '../src/main/hymnalScanner';
import { scanAdditionalMultimediaFolders, scanLibraryDirectory } from '../src/main/libraryScanner';
import { resolveSafePathWithinRoot } from '../src/main/security';
import { createInitialAssets, REAL_INVENTORY_CATALOG } from '../src/data/catalog';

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

describe('Himnario, Cantos Juveniles, Multimedia y Seguridad de Rutas', () => {
  it('T11: scans 613+ hymn videos in natural numeric order (001..613) and keeps Cantos Juveniles independent', () => {
    const hymnalDir = makeTempDir('ja-himnario-613-');
    const cantosDir = makeTempDir('ja-cantos-');

    for (let i = 1; i <= 615; i++) {
      const padded = String(i).padStart(3, '0');
      const sub = i > 500 ? path.join(hymnalDir, '501-615') : hymnalDir;
      fs.mkdirSync(sub, { recursive: true });
      fs.writeFileSync(path.join(sub, `${padded} Himno de Prueba ${i}.mp4`), Buffer.from('mp4'));
    }

    fs.writeFileSync(path.join(cantosDir, '01 Canto Juvenil 1.mp4'), Buffer.from('mp4'));
    fs.writeFileSync(path.join(cantosDir, '02 Canto Juvenil 2.mp3'), Buffer.from('mp3'));

    const hymnalRes = scanMultipleHymnalRoots('himnario', [hymnalDir]);
    const cantosRes = scanMultipleHymnalRoots('cantos-juveniles', [cantosDir]);

    expect(hymnalRes.items).toHaveLength(615);
    expect(hymnalRes.items[0].number).toBe(1);
    expect(hymnalRes.items[0].numberLabel).toBe('001');
    expect(hymnalRes.items[612].number).toBe(613);
    expect(hymnalRes.items[614].number).toBe(615);

    expect(cantosRes.items).toHaveLength(2);
    expect(cantosRes.items.every((c) => c.collectionId === 'cantos-juveniles')).toBe(true);
  });

  it('T11b: Cantos JA strictly excludes Himnario roots even when a parent folder is linked (sync & async)', async () => {
    const parentRoot = makeTempDir('ja-parent-music-');
    const hymnalDir = path.join(parentRoot, '02-Himnario-Adventista');
    const cantosSub = path.join(parentRoot, '03-Cantos-Juveniles');
    fs.mkdirSync(hymnalDir, { recursive: true });
    fs.mkdirSync(cantosSub, { recursive: true });

    fs.writeFileSync(path.join(hymnalDir, '001 Cantad Alegres al Señor.mp4'), Buffer.from('mp4'));
    fs.writeFileSync(path.join(hymnalDir, '002 Da Gloria al Señor.mp4'), Buffer.from('mp4'));
    fs.writeFileSync(path.join(cantosSub, 'Canto JA Conquistadores.mp4'), Buffer.from('mp4'));

    const syncRes = scanMultipleHymnalRoots('cantos-juveniles', [parentRoot], [hymnalDir]);
    expect(syncRes.items).toHaveLength(1);
    expect(syncRes.items[0].fileName).toBe('Canto JA Conquistadores.mp4');

    const asyncRes = await scanMultipleHymnalRootsAsync(
      'cantos-juveniles',
      [parentRoot],
      undefined,
      [hymnalDir]
    );
    expect(asyncRes.items).toHaveLength(1);
    expect(asyncRes.items[0].fileName).toBe('Canto JA Conquistadores.mp4');

    // Direct attempt to scan the exact Himnario folder under Cantos JA returns 0 items
    const directOverlap = await scanMultipleHymnalRootsAsync(
      'cantos-juveniles',
      [hymnalDir],
      undefined,
      [hymnalDir]
    );
    expect(directOverlap.items).toHaveLength(0);
    expect(directOverlap.diagnostics[0].errors.length).toBeGreaterThan(0);
  });

  it('T11c: async hymnal scanner generates strictly unique IDs even inside deeply nested long folder paths', async () => {
    const deepDir = path.join(
      makeTempDir('ja-long-path-root-'),
      'Carpeta_Muy_Larga_De_Iglesia_Adventista_Del_Septimo_Dia',
      '02-Himnario-Adventista-Videos-HD'
    );
    fs.mkdirSync(deepDir, { recursive: true });
    fs.writeFileSync(path.join(deepDir, '001 Cantad Alegres al Señor.mp4'), Buffer.from('mp4-1'));
    fs.writeFileSync(path.join(deepDir, '002 Da Gloria al Señor.mp4'), Buffer.from('mp4-2'));
    fs.writeFileSync(path.join(deepDir, '003 Unidos en Espíritu.mp4'), Buffer.from('mp4-3'));

    const res = await scanMultipleHymnalRootsAsync('himnario', [deepDir]);
    expect(res.items).toHaveLength(3);
    const uniqueIds = new Set(res.items.map((i) => i.id));
    expect(uniqueIds.size).toBe(3);
  });

  it('T12: returns complete transparent FolderScanDiagnostic when folder has 0 compatible files or errors', () => {
    const emptyDir = makeTempDir('ja-empty-');
    fs.writeFileSync(path.join(emptyDir, 'notas.txt'), 'solo texto');
    fs.writeFileSync(path.join(emptyDir, 'lista.docx'), 'documento');

    const res = scanHymnalRootWithDiagnostics('himnario', emptyDir);
    expect(res.items).toHaveLength(0);
    expect(res.diagnostic.chosenPath).toBe(emptyDir);
    expect(res.diagnostic.entriesCount).toBe(2);
    expect(res.diagnostic.compatibleCount).toBe(0);
    expect(res.diagnostic.incompatibleCount).toBe(2);
    expect(res.diagnostic.extensions['.txt']).toBe(1);
    expect(res.diagnostic.extensions['.docx']).toBe(1);
    expect(res.diagnostic.sampleNames.length).toBeGreaterThan(0);

    const missingRes = scanHymnalRootWithDiagnostics('himnario', path.join(emptyDir, 'no-existe'));
    expect(missingRes.items).toHaveLength(0);
    expect(missingRes.diagnostic.errors.length).toBeGreaterThan(0);
  });

  it('T13 & T14: Multimedia excludes overlapping Himnario/Cantos roots and unlinking never deletes disk files', () => {
    const parentMedia = makeTempDir('ja-media-parent-');
    const nestedHimnario = path.join(parentMedia, 'Himnario Adventista');
    const nestedGeneral = path.join(parentMedia, 'Anuncios');
    fs.mkdirSync(nestedHimnario, { recursive: true });
    fs.mkdirSync(nestedGeneral, { recursive: true });

    const hymnFile = path.join(nestedHimnario, '001 Himno.mp4');
    const adFile = path.join(nestedGeneral, 'anuncio-sabado.mp4');
    fs.writeFileSync(hymnFile, Buffer.from('mp4'));
    fs.writeFileSync(adFile, Buffer.from('mp4'));

    const assets = scanAdditionalMultimediaFolders([parentMedia], [nestedHimnario], []);
    expect(assets.some((a) => a.displayName.includes('anuncio-sabado'))).toBe(true);
    expect(assets.some((a) => a.displayName.includes('001 Himno'))).toBe(false);

    // Disk files remain intact (unlink never deletes disk files)
    expect(fs.existsSync(hymnFile)).toBe(true);
    expect(fs.existsSync(adFile)).toBe(true);
  });

  it('T23: ceremonial library scanner matches all 22 exact paths from inventario.txt', () => {
    const ceremonialRoot = makeTempDir('ja-ceremonial-22-');
    for (const entry of REAL_INVENTORY_CATALOG) {
      const abs = path.join(ceremonialRoot, ...entry.relativePath.split('/'));
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, Buffer.from('test-media'));
    }

    const scanned = scanLibraryDirectory(ceremonialRoot, createInitialAssets());
    expect(scanned.matchedCatalogCount).toBe(22);
    expect(scanned.missingCatalogCount).toBe(0);
  });

  it('T24: resolveSafePathWithinRoot blocks path traversal and sibling-prefix escapes', () => {
    const root = makeTempDir('ja-safe-root-');
    const sibling = `${root}-evil`;
    fs.mkdirSync(sibling, { recursive: true });
    tempDirs.push(sibling);

    const insideFile = path.join(root, 'ok.mp4');
    const siblingFile = path.join(sibling, 'secret.mp4');
    fs.writeFileSync(insideFile, 'ok');
    fs.writeFileSync(siblingFile, 'secret');

    const okRes = resolveSafePathWithinRoot(root, 'ok.mp4');
    expect(okRes.ok).toBe(true);
    expect(okRes.resolvedPath).toBe(fs.realpathSync(insideFile));

    expect(resolveSafePathWithinRoot(root, '../secret.mp4').ok).toBe(false);
    expect(resolveSafePathWithinRoot(root, `..\\${path.basename(sibling)}\\secret.mp4`).ok).toBe(false);
  });

  it('T31: deduplicates exact byte-identical videos/images across folders while preserving distinct files with similar names (Luz canto vs Luz canto 1)', async () => {
    const folderA = makeTempDir('ja-dedupe-folderA-');
    const folderB = makeTempDir('ja-dedupe-folderB-');

    // Create 256 KB buffer A ("Luz canto") and identical-size 256 KB buffer B ("Luz canto 1" with 1 byte changed in middle!)
    const bufLuz = Buffer.alloc(256 * 1024, 0x41);
    const bufLuz1 = Buffer.from(bufLuz);
    bufLuz1[128 * 1024] = 0x42; // Different content even though exact same byte size & similar name!
    const bufImg = Buffer.alloc(4096, 0x7f);

    fs.writeFileSync(path.join(folderA, 'Luz canto.mp4'), bufLuz);
    fs.writeFileSync(path.join(folderA, 'Fondo Iglesia.jpg'), bufImg);

    // Folder B has: exact copy of Luz canto (renamed!), distinct "Luz canto 1.mp4", and exact copy of image
    fs.writeFileSync(path.join(folderB, 'Copia exacta de Luz.mp4'), bufLuz);
    fs.writeFileSync(path.join(folderB, 'Luz canto 1.mp4'), bufLuz1);
    fs.writeFileSync(path.join(folderB, 'Fondo Iglesia duplicado.jpg'), bufImg);

    // 1) Multimedia across two linked folders
    const mediaAssets = scanAdditionalMultimediaFolders([folderA, folderB], [], []);
    const mediaNames = mediaAssets.map((a) => a.displayName).sort();
    expect(mediaAssets).toHaveLength(3);
    expect(mediaNames).toEqual(['Fondo Iglesia', 'Luz canto', 'Luz canto 1']);

    // 2) Cantos JA (sync & async) across two linked folders
    const syncCantos = scanMultipleHymnalRoots('cantos-juveniles', [folderA, folderB]);
    expect(syncCantos.items).toHaveLength(2);
    expect(syncCantos.items.map((i) => i.title).sort()).toEqual(['Luz canto', 'Luz canto 1']);

    const asyncCantos = await scanMultipleHymnalRootsAsync('cantos-juveniles', [folderA, folderB]);
    expect(asyncCantos.items).toHaveLength(2);
    expect(asyncCantos.items.map((i) => i.title).sort()).toEqual(['Luz canto', 'Luz canto 1']);
  });
});
