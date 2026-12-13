import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { JaProyeccionesDatabase } from '../src/main/database';
import { OutputRouter } from '../src/main/outputRouter';
import { RemoteControlServer } from '../src/main/remoteControlServer';
import type { DisplayInfo, ScenePayload } from '../src/shared/types';

const DISPLAYS: DisplayInfo[] = [
  { id: 1, label: 'Operador', width: 1920, height: 1080, x: 0, y: 0, scaleFactor: 1, isPrimary: true },
  { id: 2, label: 'Proyector Iglesia', width: 1920, height: 1080, x: 1920, y: 0, scaleFactor: 1, isPrimary: false },
];

const tempDirs: string[] = [];
const activeServers: RemoteControlServer[] = [];

afterEach(async () => {
  while (activeServers.length > 0) {
    const srv = activeServers.pop()!;
    await srv.stop();
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('T33: Local Wi-Fi Web Remote Control Server (Operator + Preacher + PIN + QR)', () => {
  it('starts HTTP server with offline QR SVG, enforces PIN & roles, and controls Bible/PDF/Freeze/Audio', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-remote-test-'));
    tempDirs.push(tmpDir);

    const db = new JaProyeccionesDatabase({
      dbFilePath: path.join(tmpDir, 'test.sqlite'),
      managedMediaRoot: path.join(tmpDir, 'managed'),
    });
    await db.initialize();

    // Seed sample Bible version so remote Bible search & stepping can be tested
    db.importBibleVersion(
      {
        id: 'bib-rv60',
        name: 'Reina-Valera 1960',
        abbreviation: 'RV60',
        source: 'json',
        copyrightNotice: 'Uso de prueba',
        importedAt: new Date().toISOString(),
        verseCount: 4,
      },
      [
        { book: 'San Juan', chapter: 3, verse: 15, text: 'para que todo aquel que en él cree...' },
        { book: 'San Juan', chapter: 3, verse: 16, text: 'Porque de tal manera amó Dios al mundo...' },
        { book: 'San Juan', chapter: 3, verse: 17, text: 'Porque no envió Dios a su Hijo al mundo...' },
        { book: 'San Juan', chapter: 3, verse: 18, text: 'El que en él cree, no es condenado...' },
      ]
    );

    const router = new OutputRouter({ displays: DISPLAYS });
    const principal = router.getState().outputs.find((o) => o.role === 'principal')!;

    // Project a 5-page PDF presentation initially
    const pdfScene: ScenePayload = {
      id: 'pdf-sermon-p1',
      label: 'Sermón Sábado (pág. 1/5)',
      type: 'pdf-page',
      assetId: 'sermon1',
      aspectFit: 'contain',
      pdfPage: {
        pdfUrl: 'ja-media://asset/sermon1',
        pageNumber: 1,
        totalPages: 5,
        title: 'Sermón Sábado',
      },
    };
    router.publishToOutputs({ scene: pdfScene, targetOutputIds: [principal.id] });

    const server = new RemoteControlServer({
      db,
      router,
      appVersion: '1.28.0',
      getIconPngPath: () => null,
      captureOutputFrame: async () => 'data:image/jpeg;base64,/9j/mock-remote-capture',
    });
    activeServers.push(server);

    const status = await server.start({ port: 0, pinEnabled: true, pin: '4821' });
    expect(status.running).toBe(true);
    expect(status.port).toBeGreaterThan(0);
    expect(status.qrSvg).toContain('<svg');

    const baseUrl = `http://127.0.0.1:${status.port}`;

    // 1. PWA HTML loads with both modes
    const htmlRes = await fetch(`${baseUrl}/`);
    expect(htmlRes.status).toBe(200);
    const html = await htmlRes.text();
    expect(html).toContain('JA Proyecciones Lab');
    expect(html).toContain('Predicador');
    expect(html).toContain('Cabina (Operador)');

    // 2. Protected route rejects unauthenticated access (401)
    const unauthRes = await fetch(`${baseUrl}/api/state`);
    expect(unauthRes.status).toBe(401);

    // 3. Wrong PIN rejected (401)
    const badPinRes = await fetch(`${baseUrl}/api/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '0000', mode: 'preacher' }),
    });
    expect(badPinRes.status).toBe(401);

    // 4. Preacher login with correct PIN succeeds
    const prAuthRes = await fetch(`${baseUrl}/api/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '4821', mode: 'preacher' }),
    });
    expect(prAuthRes.status).toBe(200);
    const prAuth = (await prAuthRes.json()) as { token: string; mode: string };
    expect(prAuth.mode).toBe('preacher');

    // Preacher can advance PowerPoint/PDF slide -> page 2
    const stepRes = await fetch(`${baseUrl}/api/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Remote-Token': prAuth.token },
      body: JSON.stringify({ type: 'smart-step', direction: 'next' }),
    });
    expect(stepRes.status).toBe(200);
    expect(router.getState().outputs.find((o) => o.id === principal.id)!.scene?.pdfPage?.pageNumber).toBe(2);

    // Preacher CANNOT trigger operator-only actions (403)
    const forbiddenRes = await fetch(`${baseUrl}/api/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Remote-Token': prAuth.token },
      body: JSON.stringify({ type: 'clear-program' }),
    });
    expect(forbiddenRes.status).toBe(403);

    // 5. Operator login & full control (Bible canonical range search + projection + Freeze + mute)
    const opAuthRes = await fetch(`${baseUrl}/api/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '4821', mode: 'operator' }),
    });
    const opAuth = (await opAuthRes.json()) as { token: string };

    const bibRes = await fetch(
      `${baseUrl}/api/library?tab=bibles&versionId=bib-rv60&q=${encodeURIComponent('Juan 3:15-17')}`,
      { headers: { 'X-Remote-Token': opAuth.token } }
    );
    const bibData = (await bibRes.json()) as { verses: { verse: number }[] };
    expect(bibData.verses.map((v) => v.verse)).toEqual([15, 16, 17]);

    // Operator freezes screen -> captures frame via captureOutputFrame
    const freezeRes = await fetch(`${baseUrl}/api/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Remote-Token': opAuth.token },
      body: JSON.stringify({ type: 'toggle-freeze', force: true }),
    });
    expect(freezeRes.status).toBe(200);
    let pOut = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(pOut.isFrozen).toBe(true);
    expect(pOut.frozenSnapshotUrl).toBe('data:image/jpeg;base64,/9j/mock-remote-capture');

    // Operator projects Bible verse behind Freeze & toggles mute
    await fetch(`${baseUrl}/api/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Remote-Token': opAuth.token },
      body: JSON.stringify({
        type: 'project-bible',
        versionId: 'bib-rv60',
        book: 'San Juan',
        chapter: 3,
        verseStart: 16,
        verseEnd: 16,
      }),
    });
    await fetch(`${baseUrl}/api/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Remote-Token': opAuth.token },
      body: JSON.stringify({ type: 'set-mute', muted: true }),
    });
    pOut = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(pOut.scene?.type).toBe('bible');
    expect(pOut.scene?.bible?.reference).toBe('San Juan 3:16');
    expect(pOut.isFrozen).toBe(true);
    expect(pOut.muted).toBe(true);

    // Preacher smart-step on Bible verse advances to verse 17!
    await fetch(`${baseUrl}/api/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Remote-Token': prAuth.token },
      body: JSON.stringify({ type: 'smart-step', direction: 'next' }),
    });
    pOut = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(pOut.scene?.bible?.reference).toBe('San Juan 3:17');
  });
});
