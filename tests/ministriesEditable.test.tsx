import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { JaProyeccionesDatabase } from '../src/main/database';
import { OutputRouter } from '../src/main/outputRouter';
import { RemoteControlServer } from '../src/main/remoteControlServer';
import {
  createCustomMinistry,
  deleteOrHideMinistry,
  getPinnedMinistries,
  getVisibleMinistries,
  resolveMinistries,
  upsertMinistry,
} from '../src/shared/ministries';

const tempDirs: string[] = [];
const activeServers: RemoteControlServer[] = [];

afterEach(async () => {
  while (activeServers.length > 0) {
    await activeServers.pop()!.stop();
  }
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('T38: Editable Church Ministries & Sidebar Pinning (v1.32.0)', () => {
  it('provides Adventist defaults (MM, MIA, Escuela Sabática) and supports creating, pinning, hiding, and deleting custom sections', () => {
    const base = resolveMinistries(undefined);
    expect(base.some((m) => m.id === 'mm')).toBe(true);
    expect(base.some((m) => m.id === 'mia')).toBe(true);
    expect(base.some((m) => m.id === 'escuela-sabatica')).toBe(true);

    // Pin MM and create a custom pinned section
    const mm = base.find((m) => m.id === 'mm')!;
    let list = upsertMinistry(base, { ...mm, pinnedToSidebar: true });
    const custom = createCustomMinistry(
      { name: 'Semana de Oración', icon: '🙏', color: '#7C3AED', pinnedToSidebar: true },
      list
    );
    list = upsertMinistry(list, custom);

    const pinned = getPinnedMinistries(list);
    expect(pinned.map((m) => m.id)).toContain('mm');
    expect(pinned.map((m) => m.id)).toContain(custom.id);

    // Hiding a built-in marks hidden:true and unpins; deleting a custom removes it cleanly
    const hidBuiltIn = deleteOrHideMinistry(list, 'mm');
    expect(hidBuiltIn.wasBuiltIn).toBe(true);
    expect(getVisibleMinistries(hidBuiltIn.nextList).some((m) => m.id === 'mm')).toBe(false);
    expect(getPinnedMinistries(hidBuiltIn.nextList).some((m) => m.id === 'mm')).toBe(false);

    const delCustom = deleteOrHideMinistry(hidBuiltIn.nextList, custom.id);
    expect(delCustom.wasBuiltIn).toBe(false);
    expect(delCustom.nextList.some((m) => m.id === custom.id)).toBe(false);

    // 'general' can never be deleted or hidden
    const tryGen = deleteOrHideMinistry(delCustom.nextList, 'general');
    expect(getVisibleMinistries(tryGen.nextList).some((m) => m.id === 'general')).toBe(true);
  });

  it('persists customMinistries in SQLite + JSON backup and serves them in Remote Control honors tab', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-min-test-'));
    tempDirs.push(tmpDir);

    const db = new JaProyeccionesDatabase({
      dbFilePath: path.join(tmpDir, 'test.sqlite'),
      managedMediaRoot: path.join(tmpDir, 'managed'),
    });
    await db.initialize();

    const base = resolveMinistries(undefined);
    const mia = base.find((m) => m.id === 'mia')!;
    const custom = createCustomMinistry(
      { name: 'Camporee 2026', icon: '⛺', color: '#16A34A', pinnedToSidebar: true },
      base
    );
    let list = upsertMinistry(base, { ...mia, pinnedToSidebar: true });
    list = upsertMinistry(list, custom);

    db.updateSettings({ customMinistries: list });
    db.saveAsset({
      id: 'vid-mia-1',
      category: 'videos',
      ministry: 'mia',
      displayName: 'Canto Infantil Misionero',
      externalPath: path.join(tmpDir, 'mia.mp4'),
      mimeType: 'video/mp4',
      mediaType: 'video',
      tags: [],
      status: 'available',
      source: 'imported',
      updatedAt: new Date().toISOString(),
    });
    db.saveCustomTemplate({
      id: 'tpl-mia-1',
      kind: 'template',
      ministry: 'mia',
      accentColor: '#EA580C',
      title: 'Sábado del Niño',
      body: 'Bienvenidos al programa especial de MIA.',
      sourcePages: [],
    });

    // Verify JSON backup includes customMinistries
    const backup = db.exportJsonBackup();
    expect(backup.settings.customMinistries?.some((m) => m.id === custom.id)).toBe(true);

    // Verify Remote Control exposes MIA & pinned custom section and filters by min:mia
    const router = new OutputRouter({
      displays: [
        { id: 1, label: 'Op', width: 1920, height: 1080, x: 0, y: 0, scaleFactor: 1, isPrimary: true },
      ],
    });
    const server = new RemoteControlServer({
      db,
      router,
      appVersion: '1.32.0',
      getIconPngPath: () => null,
      captureOutputFrame: async () => null,
    });
    activeServers.push(server);
    const status = await server.start({ port: 0, pinEnabled: false });
    const baseUrl = `http://127.0.0.1:${status.port}`;

    const res = await fetch(`${baseUrl}/api/library?tab=honors&section=min:mia`);
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      customSections: { id: string; count: number }[];
      assets: { id: string }[];
      templates: { id: string }[];
    };
    expect(data.customSections.some((s) => s.id === 'mia' && s.count === 2)).toBe(true);
    expect(data.customSections.some((s) => s.id === custom.id)).toBe(true);
    expect(data.assets.map((a) => a.id)).toEqual(['vid-mia-1']);
    expect(data.templates.map((t) => t.id)).toEqual(['tpl-mia-1']);

    db.markCleanShutdown();
  });
});
