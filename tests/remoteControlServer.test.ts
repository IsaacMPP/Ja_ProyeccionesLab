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

    // Seed a real Honor image + pure Multimedia video to verify strict separation & thumbnails
    const honorImgPath = path.join(tmpDir, 'bandera-mx.png');
    fs.writeFileSync(honorImgPath, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    db.saveAsset({
      id: 'asset-honor-mx',
      category: 'honores-mexico',
      ministry: 'mexico',
      displayName: 'Bandera de México',
      externalPath: honorImgPath,
      mimeType: 'image/png',
      mediaType: 'image',
      tags: ['honores'],
      status: 'available',
      source: 'imported',
      updatedAt: new Date().toISOString(),
    });
    db.saveAsset({
      id: 'asset-vid-promo',
      category: 'videos',
      ministry: 'general',
      displayName: 'Anuncio Juvenil Sábado',
      externalPath: path.join(tmpDir, 'promo.mp4'),
      mimeType: 'video/mp4',
      mediaType: 'video',
      tags: [],
      status: 'available',
      source: 'imported',
      updatedAt: new Date().toISOString(),
    });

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

    // 6. Strict section separation: Media does NOT mix Honors, and Honors has its own endpoint + thumbnail!
    const medRes = await fetch(`${baseUrl}/api/library?tab=media&kind=video`, {
      headers: { 'X-Remote-Token': opAuth.token },
    });
    const medData = (await medRes.json()) as {
      counts: { video: number; image: number };
      assets: { id: string }[];
    };
    expect(medData.counts.video).toBe(1);
    expect(medData.counts.image).toBe(0); // Honor image must NOT leak into Multimedia!
    expect(medData.assets.map((a) => a.id)).toEqual(['asset-vid-promo']);

    const honRes = await fetch(`${baseUrl}/api/library?tab=honors&section=honores`, {
      headers: { 'X-Remote-Token': opAuth.token },
    });
    const honData = (await honRes.json()) as {
      counts: { honores: number };
      assets: { id: string; hasThumb: boolean }[];
    };
    expect(honData.counts.honores).toBe(1);
    expect(honData.assets[0].id).toBe('asset-honor-mx');
    expect(honData.assets[0].hasThumb).toBe(true);

    // Authenticated thumbnail endpoint serves real PNG for image asset and 404 for video
    const thumbOk = await fetch(
      `${baseUrl}/api/asset-thumb?id=asset-honor-mx&token=${encodeURIComponent(opAuth.token)}`
    );
    expect(thumbOk.status).toBe(200);
    expect(thumbOk.headers.get('content-type')).toBe('image/png');
    const thumbVid = await fetch(
      `${baseUrl}/api/asset-thumb?id=asset-vid-promo&token=${encodeURIComponent(opAuth.token)}`
    );
    expect(thumbVid.status).toBe(404);
  });

  it('T35: persists active Bible theme BG & custom template BG across app restarts and applies them when projecting from Mobile Remote', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-bible-bg-test-'));
    tempDirs.push(tmpDir);
    const dbPath = path.join(tmpDir, 'test.sqlite');

    // 1. First session: user configures a Bible theme with a custom image BG + custom template with BG
    const db1 = new JaProyeccionesDatabase({
      dbFilePath: dbPath,
      managedMediaRoot: path.join(tmpDir, 'managed'),
    });
    await db1.initialize();

    db1.importBibleVersion(
      {
        id: 'bib-rv60',
        name: 'Reina-Valera 1960',
        abbreviation: 'RV60',
        source: 'json',
        copyrightNotice: 'Prueba',
        importedAt: new Date().toISOString(),
        verseCount: 1,
      },
      [{ book: 'Salmos', chapter: 23, verse: 1, text: 'Jehová es mi pastor; nada me faltará.' }]
    );

    const customBibleStyle = {
      id: 'style-iglesia-bg',
      name: 'Tema Iglesia con Fondo',
      fontFamily: 'Georgia, Cambria, serif',
      fontSize: 4.1,
      fontWeight: 'bold' as const,
      textColor: '#FFFFFF',
      referenceColor: '#FFD100',
      lineHeight: 1.5,
      textAlign: 'center' as const,
      verticalAlign: 'center' as const,
      safeMarginPct: 7,
      plateColor: '#071B35',
      plateOpacity: 0.55,
      backgroundType: 'image' as const,
      backgroundColor: '#000000',
      backgroundGradient: '',
      backgroundAssetId: 'bg-iglesia-hero',
      backgroundImageFit: 'cover' as const,
      backgroundOpacity: 0.9,
      showReference: true,
      showVersion: true,
      versesPerSlide: 1 as const,
      textShadow: true,
    };
    db1.saveBibleStyle(customBibleStyle);
    db1.updateSettings({
      activeBibleStyleId: customBibleStyle.id,
      activeBibleStyle: customBibleStyle,
    });

    db1.saveCustomTemplate({
      id: 'tpl-bienvenida-bg',
      kind: 'template',
      ministry: 'general',
      title: 'Bienvenidos Iglesia',
      body: 'Feliz Sábado',
      sourcePages: [],
      style: customBibleStyle,
    });

    // 2. Simulate full app close & reopen with a brand-new SQLite instance reading from disk
    const db2 = new JaProyeccionesDatabase({
      dbFilePath: dbPath,
      managedMediaRoot: path.join(tmpDir, 'managed'),
    });
    await db2.initialize();

    const restoredStyle = db2.getActiveBibleStyle();
    expect(restoredStyle.id).toBe('style-iglesia-bg');
    expect(restoredStyle.backgroundType).toBe('image');
    expect(restoredStyle.backgroundAssetId).toBe('bg-iglesia-hero');
    expect(restoredStyle.fontFamily).toBe('Georgia, Cambria, serif');

    const restoredTpl = db2.listCustomTemplates().find((t) => t.id === 'tpl-bienvenida-bg');
    expect(restoredTpl?.style?.backgroundType).toBe('image');
    expect(restoredTpl?.style?.backgroundAssetId).toBe('bg-iglesia-hero');

    // 3. Project Bible verse from Mobile Remote Control -> MUST inherit exact saved BG & typography!
    const router = new OutputRouter({ displays: DISPLAYS });
    const principal = router.getState().outputs.find((o) => o.role === 'principal')!;
    const server = new RemoteControlServer({
      db: db2,
      router,
      appVersion: '1.29.1',
      getIconPngPath: () => null,
      captureOutputFrame: async () => null,
    });
    activeServers.push(server);
    const st = await server.start({ port: 0, pinEnabled: false });
    const baseUrl = `http://127.0.0.1:${st.port}`;

    const projRes = await fetch(`${baseUrl}/api/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'project-bible',
        versionId: 'bib-rv60',
        book: 'Salmos',
        chapter: 23,
        verseStart: 1,
        verseEnd: 1,
      }),
    });
    expect(projRes.status).toBe(200);
    const liveOut = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(liveOut.scene?.type).toBe('bible');
    expect(liveOut.scene?.bible?.style?.backgroundType).toBe('image');
    expect(liveOut.scene?.bible?.style?.backgroundAssetId).toBe('bg-iglesia-hero');
    expect(liveOut.scene?.bible?.style?.fontFamily).toBe('Georgia, Cambria, serif');
  });
});
