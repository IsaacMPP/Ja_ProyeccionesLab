// @vitest-environment jsdom
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/renderer/components/PdfPageCanvas', () => ({
  PdfPageCanvas: () => null,
}));

import { JaProyeccionesDatabase } from '../src/main/database';
import { LOCAL_REHEARSAL_OUTPUT_ID, OutputRouter } from '../src/main/outputRouter';
import { RemoteControlServer } from '../src/main/remoteControlServer';
import { SceneRenderer } from '../src/projection/SceneRenderer';
import { buildSceneFromCue } from '../src/renderer/sceneBuilder';
import { DEFAULT_BIBLE_STYLE } from '../src/shared/utils';
import type { Cue, DisplayInfo, PlaybackSession, ScenePayload } from '../src/shared/types';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

describe('T36: Phase 1 Stability Regression Suite (v1.30.0)', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    Object.defineProperty(HTMLMediaElement.prototype, 'play', {
      configurable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
      configurable: true,
      value: vi.fn(),
    });
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('builds pdf-page scenes from Program cues using both pdfAssetId and legacy assetId', () => {
    const emptyCtx = {
      assetsById: new Map(),
      slidesById: new Map(),
      candidatesById: new Map(),
      songsById: new Map(),
      hymnalItemsById: new Map(),
      defaultAspectFit: 'contain' as const,
    };

    const cueNew: Cue = {
      id: 'c1',
      order: 1,
      title: 'Sermón Pág 3',
      type: 'pdf-page',
      pdfAssetId: 'pdf-abc',
      pdfPage: 3,
      advancePolicy: 'manual',
      enabled: true,
    };
    const sceneNew = buildSceneFromCue(cueNew, emptyCtx);
    expect(sceneNew.type).toBe('pdf-page');
    expect(sceneNew.pdfPage?.pageNumber).toBe(3);
    expect(sceneNew.pdfPage?.pdfUrl).toContain('pdf-abc');

    const cueLegacy: Cue = {
      id: 'c2',
      order: 2,
      title: 'Legacy PDF Pág 2',
      type: 'pdf-page',
      assetId: 'pdf-legacy',
      pdfPage: 2,
      advancePolicy: 'manual',
      enabled: true,
    };
    const sceneLegacy = buildSceneFromCue(cueLegacy, emptyCtx);
    expect(sceneLegacy.type).toBe('pdf-page');
    expect(sceneLegacy.pdfPage?.pageNumber).toBe(2);
    expect(sceneLegacy.pdfPage?.pdfUrl).toContain('pdf-legacy');
  });

  it('renders looping <video> for Bible video backgrounds and preserves <video> DOM node when toggling Fundido <-> Cortar', () => {
    const bibleWithVideoBg: ScenePayload = {
      id: 'bib-vid',
      label: 'Juan 3:16',
      type: 'bible',
      aspectFit: 'contain',
      bible: {
        reference: 'Juan 3:16',
        versionName: 'RV60',
        text: 'Porque de tal manera amó Dios al mundo...',
        slideIndex: 0,
        totalSlides: 1,
        style: {
          ...DEFAULT_BIBLE_STYLE,
          backgroundType: 'image',
          backgroundAssetId: 'bg-loop-mp4',
          backgroundMediaType: 'video',
        },
      },
    };

    act(() => {
      root.render(
        <SceneRenderer scene={bibleWithVideoBg} isPublicOutput={true} transitionMs={400} />
      );
    });
    const bgVideo = container.querySelector('video');
    expect(bgVideo).toBeTruthy();
    expect(bgVideo?.getAttribute('src')).toBe('ja-media://asset/bg-loop-mp4');

    // Now test live video scene does NOT unmount when switching transitionMs 500 -> 0 -> 500
    const videoScene: ScenePayload = {
      id: 'vid-live',
      label: 'Himno 001',
      type: 'asset-video',
      assetId: 'hymn-001',
      mediaUrl: 'ja-media://hymnal-item/hymn-001',
      aspectFit: 'contain',
    };
    const session: PlaybackSession = {
      id: 's1',
      mediaUrl: 'ja-media://hymnal-item/hymn-001',
      title: 'Himno 001',
      playing: true,
      currentTime: 10,
      duration: 180,
      targetOutputIds: ['out-1'],
      commandSeq: 1,
      lastCommand: 'play',
      seekTarget: 0,
    };

    act(() => {
      root.render(
        <SceneRenderer scene={videoScene} isPublicOutput={true} transitionMs={500} session={session} />
      );
    });
    const videoElBefore = container.querySelector('video[src="ja-media://hymnal-item/hymn-001"]');
    expect(videoElBefore).toBeTruthy();

    // Switch to Cortar (0ms) — MUST keep exact same DOM <video> instance!
    act(() => {
      root.render(
        <SceneRenderer scene={videoScene} isPublicOutput={true} transitionMs={0} session={session} />
      );
    });
    const videoElAfter = container.querySelector('video[src="ja-media://hymnal-item/hymn-001"]');
    expect(videoElAfter).toBe(videoElBefore);
  });

  it('deletes removed Multimedia folder assets from SQLite and preserves hymnal + local managedMediaRoot on backup restore', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-db-p1-'));
    tempDirs.push(tmpDir);
    const dbPath = path.join(tmpDir, 'test.sqlite');
    const managedA = path.join(tmpDir, 'managed-a');
    const folderToRemove = path.join(tmpDir, 'carpeta-videos');

    const db = new JaProyeccionesDatabase({ dbFilePath: dbPath, managedMediaRoot: managedA });
    await db.initialize();

    db.saveAsset({
      id: 'vid-folder-1',
      category: 'videos',
      ministry: 'general',
      displayName: 'Video Temporal',
      rootPath: folderToRemove,
      relativePath: 'clip.mp4',
      mimeType: 'video/mp4',
      mediaType: 'video',
      tags: [],
      status: 'available',
      source: 'multimedia-folder',
      updatedAt: new Date().toISOString(),
    });
    db.saveHymnalItems('himnario', [
      {
        id: 'himnario:001',
        collectionId: 'himnario',
        hymnNumber: 1,
        title: 'Cantad alegres al Señor',
        fileName: '001.mp4',
        rootPath: tmpDir,
        relativePath: '001.mp4',
        mediaType: 'video',
        mimeType: 'video/mp4',
        fileSize: 1024,
        mtimeMs: 1,
      },
    ]);

    // Remove folder -> must actually DELETE from SQLite
    db.deleteAssetsByRoot(folderToRemove);
    expect(db.getAsset('vid-folder-1')).toBeNull();

    // Export backup & restore onto another PC with different managedMediaRoot
    const backup = db.exportJsonBackup();
    expect(backup.hymnalCollections.himnario).toHaveLength(1);
    db.markCleanShutdown();

    // Reopen fresh DB -> removed folder asset MUST still be gone!
    const db2 = new JaProyeccionesDatabase({ dbFilePath: dbPath, managedMediaRoot: managedA });
    await db2.initialize();
    expect(db2.getAsset('vid-folder-1')).toBeNull();
    db2.markCleanShutdown();

    // Restore onto Machine B with different managedMediaRoot
    const managedB = path.join(tmpDir, 'managed-b');
    const dbB = new JaProyeccionesDatabase({
      dbFilePath: path.join(tmpDir, 'machine-b.sqlite'),
      managedMediaRoot: managedB,
    });
    await dbB.initialize();
    const res = dbB.restoreJsonBackup(backup);
    expect(res.ok).toBe(true);
    expect(dbB.getSettings().managedMediaRoot).toBe(managedB);
    expect(dbB.listHymnalItems('himnario')).toHaveLength(1);
    dbB.markCleanShutdown();
  });

  it('demotes local rehearsal on HDMI hot-plug, avoids black flash during playlist, and unmutes principal on stopAllAudio', () => {
    const singleDisplay: DisplayInfo[] = [
      { id: 1, label: 'Laptop', width: 1920, height: 1080, x: 0, y: 0, scaleFactor: 1, isPrimary: true },
    ];
    const router = new OutputRouter({
      displays: singleDisplay,
      defaultLogoAssetId: 'logo-anim',
      defaultLogoMediaType: 'video',
      defaultIdleBackgroundAssetId: 'bg-anim',
      defaultIdleBackgroundMediaType: 'video',
      hymnEndBehavior: 'black',
    });

    // Initially only local rehearsal is principal
    expect(
      router.getState().outputs.find((o) => o.id === LOCAL_REHEARSAL_OUTPUT_ID)?.role
    ).toBe('principal');

    // Hot-plug external HDMI projector -> new HDMI becomes principal, local rehearsal demoted to auxiliary!
    const dualDisplays: DisplayInfo[] = [
      ...singleDisplay,
      { id: 2, label: 'Proyector HDMI', width: 1920, height: 1080, x: 1920, y: 0, scaleFactor: 1, isPrimary: false },
    ];
    router.reconcileDisplays(dualDisplays);
    const outs = router.getState().outputs;
    const principals = outs.filter((o) => o.role === 'principal');
    expect(principals).toHaveLength(1);
    expect(principals[0].id).toBe('out-display-2');
    expect(principals[0].logoMediaType).toBe('video');
    expect(principals[0].idleBackgroundMediaType).toBe('video');
    expect(outs.find((o) => o.id === LOCAL_REHEARSAL_OUTPUT_ID)?.role).toBe('auxiliary');

    // During active playlist, ending a hymn with hymnEndBehavior='black' MUST NOT flash black!
    const videoScene: ScenePayload = {
      id: 'pl-1',
      label: 'Himno 1',
      type: 'asset-video',
      mediaUrl: 'ja-media://hymnal-item/h1',
      aspectFit: 'contain',
    };
    router.publishToOutputs({ scene: videoScene, targetOutputIds: ['out-display-2'] });
    router.updatePlaylistRuntime({ playing: true, activePlaylistId: 'pl', currentIndex: 0 });
    const sessId = router.getState().outputs.find((o) => o.id === 'out-display-2')!.sessionId!;
    router.reportOutputSessionProgress('out-display-2', {
      sessionId: sessId,
      currentTime: 100,
      duration: 100,
      playing: false,
      ended: true,
    });
    expect(router.getState().outputs.find((o) => o.id === 'out-display-2')!.isBlack).toBe(false);

    // Solo Audio under 'pause' policy mutes principal; stopAllAudio MUST restore principal muted=false!
    router.controlSoloAudio({ action: 'duck-policy', duckPolicy: 'pause' });
    router.controlOutputSession('out-display-2', { action: 'play' });
    router.controlSoloAudio({
      action: 'load',
      assetId: 'bgm-1',
      mediaUrl: 'ja-media://asset/bgm-1',
      title: 'Fondo Musical',
    });
    expect(router.getState().outputs.find((o) => o.id === 'out-display-2')!.muted).toBe(true);
    router.stopAllAudio();
    expect(router.getState().outputs.find((o) => o.id === 'out-display-2')!.muted).toBe(false);
  });

  it('enforces token-only auth (blocks ?pin= bypass), reports 6-digit pinLength, and uses youtube:<id> for remote Solo Audio', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-rem-p1-'));
    tempDirs.push(tmpDir);

    const db = new JaProyeccionesDatabase({
      dbFilePath: path.join(tmpDir, 'test.sqlite'),
      managedMediaRoot: path.join(tmpDir, 'managed'),
    });
    await db.initialize();
    db.updateSettings({
      savedYouTubeVideos: [
        {
          videoId: 'dQw4w9WgXcQ',
          title: 'Alabanza Especial',
          embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0',
          originalUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
          addedAt: new Date().toISOString(),
        },
      ],
    });

    const router = new OutputRouter({
      displays: [
        { id: 1, label: 'Op', width: 1920, height: 1080, x: 0, y: 0, scaleFactor: 1, isPrimary: true },
        { id: 2, label: 'Proj', width: 1920, height: 1080, x: 1920, y: 0, scaleFactor: 1, isPrimary: false },
      ],
    });
    const server = new RemoteControlServer({
      db,
      router,
      appVersion: '1.30.0',
      getIconPngPath: () => null,
      captureOutputFrame: async () => null,
    });
    activeServers.push(server);

    const status = await server.start({ port: 0, pinEnabled: true, pin: '654321' });
    const baseUrl = `http://127.0.0.1:${status.port}`;

    // 1. /api/info reports pinLength=6
    const info = (await (await fetch(`${baseUrl}/api/info`)).json()) as { pinLength: number };
    expect(info.pinLength).toBe(6);

    // 2. Direct ?pin= and X-Remote-Pin header bypass MUST be rejected (401)
    const bypassQuery = await fetch(`${baseUrl}/api/state?pin=654321`);
    expect(bypassQuery.status).toBe(401);
    const bypassHeader = await fetch(`${baseUrl}/api/state`, {
      headers: { 'X-Remote-Pin': '654321' },
    });
    expect(bypassHeader.status).toBe(401);

    // 3. Authenticate via POST /api/auth and trigger YouTube Solo Audio
    const authRes = await fetch(`${baseUrl}/api/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '654321', mode: 'operator' }),
    });
    expect(authRes.status).toBe(200);
    const { token } = (await authRes.json()) as { token: string };

    const ytRes = await fetch(`${baseUrl}/api/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Remote-Token': token },
      body: JSON.stringify({ type: 'project-youtube', videoId: 'dQw4w9WgXcQ', audioOnly: true }),
    });
    expect(ytRes.status).toBe(200);
    expect(router.getState().soloAudioChannel.mediaUrl).toBe('youtube:dQw4w9WgXcQ');
    db.markCleanShutdown();
  });
});
