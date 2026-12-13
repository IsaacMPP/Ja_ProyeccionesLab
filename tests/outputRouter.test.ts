// =============================================================================
// Tests: OutputRouter, Multipantalla, Preview Isolation, Late-Join Sync,
// Solo Audio & Live Controls (T02, T03, T04, T05, T06, T09, T16, T22)
// =============================================================================

import { describe, expect, it } from 'vitest';
import { OutputRouter } from '../src/main/outputRouter';
import type { DisplayInfo, ScenePayload } from '../src/shared/types';

const DISPLAYS_3: DisplayInfo[] = [
  { id: 1, label: 'Laptop Operador', width: 1920, height: 1080, x: 0, y: 0, scaleFactor: 1.25, isPrimary: true },
  { id: 2, label: 'Proyector Principal HDMI', width: 1920, height: 1080, x: 1920, y: 0, scaleFactor: 1, isPrimary: false },
  { id: 3, label: 'Pantalla Auxiliar Spacedesk', width: 1280, height: 720, x: 3840, y: 0, scaleFactor: 1, isPrimary: false },
];

const VIDEO_SCENE_A: ScenePayload = {
  id: 'vid-001',
  label: '001 · Cantad alegres al Señor',
  type: 'asset-video',
  mediaUrl: 'ja-media://hymnal-item/h1',
  mimeType: 'video/mp4',
  aspectFit: 'contain',
};

const BIBLE_SCENE: ScenePayload = {
  id: 'bible-gn-1-1',
  label: 'Génesis 1:1 (RV60)',
  type: 'bible',
  aspectFit: 'contain',
  bible: {
    reference: 'Génesis 1:1',
    versionName: 'RV60',
    text: 'En el principio creó Dios los cielos y la tierra.',
    slideIndex: 0,
    totalSlides: 1,
  },
};

describe('OutputRouter — Multipantalla y aislamiento Preview/Program', () => {
  it('T02 & T06: maps 1:1 displays, protects operator laptop, Principal audible & Auxiliaries muted', () => {
    const router = new OutputRouter({ displays: DISPLAYS_3 });
    const state = router.getState();

    expect(state.outputs).toHaveLength(3);
    const op = state.outputs.find((o) => o.displayId === 1)!;
    const principal = state.outputs.find((o) => o.displayId === 2)!;
    const aux = state.outputs.find((o) => o.displayId === 3)!;

    expect(op.role).toBe('operator');
    expect(principal.role).toBe('principal');
    expect(principal.muted).toBe(false);
    expect(aux.role).toBe('auxiliary');
    expect(aux.muted).toBe(true);

    // Operator screen must NEVER receive public published scenes
    router.publishToOutputs({ scene: BIBLE_SCENE, targetOutputIds: [op.id, principal.id] });
    const after = router.getState();
    expect(after.outputs.find((o) => o.id === op.id)!.scene).toBeNull();
    expect(after.outputs.find((o) => o.id === principal.id)!.scene?.id).toBe(BIBLE_SCENE.id);
  });

  it('T03: changing Preview scene NEVER alters Program output or active PlaybackSession', () => {
    const router = new OutputRouter({ displays: DISPLAYS_3 });
    const principal = router.getState().outputs.find((o) => o.role === 'principal')!;

    router.publishToOutputs({ scene: VIDEO_SCENE_A, targetOutputIds: [principal.id] });
    const sessionId = router.getState().outputs.find((o) => o.id === principal.id)!.sessionId!;
    router.reportOutputSessionProgress(principal.id, {
      sessionId,
      currentTime: 25,
      duration: 180,
      playing: true,
    });

    // Load a completely different scene in Preview
    router.setPreviewScene(BIBLE_SCENE);
    const after = router.getState();

    expect(after.previewScene?.id).toBe(BIBLE_SCENE.id);
    expect(after.outputs.find((o) => o.id === principal.id)!.scene?.id).toBe(VIDEO_SCENE_A.id);
    expect(after.sessions[sessionId].currentTime).toBe(25);
    expect(after.sessions[sessionId].playing).toBe(true);
  });

  it('T04: independent content on Principal and Auxiliary + transfer Auxiliary -> Principal + inspect does not change Principal', () => {
    const router = new OutputRouter({ displays: DISPLAYS_3 });
    const principal = router.getState().outputs.find((o) => o.role === 'principal')!;
    const aux = router.getState().outputs.find((o) => o.role === 'auxiliary')!;

    router.publishToOutputs({ scene: BIBLE_SCENE, targetOutputIds: [principal.id] });
    router.publishToOutputs({ scene: VIDEO_SCENE_A, targetOutputIds: [aux.id] });

    // Inspecting Auxiliary changes ONLY inspectedOutputId, NEVER Principal role or scene
    router.inspectOutput(aux.id);
    let st = router.getState();
    expect(st.inspectedOutputId).toBe(aux.id);
    expect(st.outputs.find((o) => o.id === principal.id)!.role).toBe('principal');
    expect(st.outputs.find((o) => o.id === principal.id)!.scene?.id).toBe(BIBLE_SCENE.id);
    expect(st.outputs.find((o) => o.id === aux.id)!.scene?.id).toBe(VIDEO_SCENE_A.id);

    // Transfer content from Auxiliary (B) -> Principal (A)
    router.transferOutputContent(aux.id, principal.id);
    st = router.getState();
    expect(st.outputs.find((o) => o.id === principal.id)!.scene?.id).toBe(VIDEO_SCENE_A.id);
  });

  it('T05: sending same video to Auxiliary while Principal is at 0:30 joins shared session WITHOUT restarting Principal', () => {
    const router = new OutputRouter({ displays: DISPLAYS_3 });
    const principal = router.getState().outputs.find((o) => o.role === 'principal')!;
    const aux = router.getState().outputs.find((o) => o.role === 'auxiliary')!;

    router.publishToOutputs({ scene: VIDEO_SCENE_A, targetOutputIds: [principal.id] });
    const originalSessionId = router.getState().outputs.find((o) => o.id === principal.id)!.sessionId!;
    const seqBefore = router.getState().sessions[originalSessionId].commandSeq;

    // Principal advances to 0:30
    router.reportOutputSessionProgress(principal.id, {
      sessionId: originalSessionId,
      currentTime: 30,
      duration: 180,
      playing: true,
    });

    // Now publish the SAME video to Auxiliary
    router.publishToOutputs({ scene: VIDEO_SCENE_A, targetOutputIds: [aux.id] });
    const after = router.getState();
    const pAfter = after.outputs.find((o) => o.id === principal.id)!;
    const auxAfter = after.outputs.find((o) => o.id === aux.id)!;

    expect(pAfter.sessionId).toBe(originalSessionId);
    expect(auxAfter.sessionId).toBe(originalSessionId);
    expect(after.sessions[originalSessionId].currentTime).toBe(30);
    expect(after.sessions[originalSessionId].commandSeq).toBe(seqBefore);
    expect(auxAfter.muted).toBe(true); // Auxiliary stays muted by default
  });

  it('T06: hot-plugging two external displays assigns first as Principal and second as Auxiliary; unplugging Auxiliary leaves Principal intact', () => {
    const router = new OutputRouter({ displays: [DISPLAYS_3[0]] });
    router.reconcileDisplays(DISPLAYS_3);

    const p = router.getState().outputs.find((o) => o.displayId === 2)!;
    const aux = router.getState().outputs.find((o) => o.displayId === 3)!;
    expect(p.role).toBe('principal');
    expect(aux.role).toBe('auxiliary');

    router.publishToOutputs({ scene: BIBLE_SCENE, targetOutputIds: [p.id] });

    // Unplug display 3
    router.reconcileDisplays(DISPLAYS_3.slice(0, 2));
    const after = router.getState();
    expect(after.outputs.find((o) => o.displayId === 3)!.connected).toBe(false);
    expect(after.outputs.find((o) => o.id === p.id)!.scene?.id).toBe(BIBLE_SCENE.id);
  });

  it('T09 & T22: Black reversible, Logo overlay, Freeze, Clear Text (keeps scene), Clear Program', () => {
    const router = new OutputRouter({ displays: DISPLAYS_3 });
    const principal = router.getState().outputs.find((o) => o.role === 'principal')!;
    router.publishToOutputs({ scene: BIBLE_SCENE, targetOutputIds: [principal.id] });

    // Clear Text keeps Bible background/scene intact
    router.setOutputAction(principal.id, { type: 'clear-text' });
    let p = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(p.textCleared).toBe(true);
    expect(p.scene?.id).toBe(BIBLE_SCENE.id);

    // Black reversible
    router.setOutputAction(principal.id, { type: 'toggle-black' });
    expect(router.getState().outputs.find((o) => o.id === principal.id)!.isBlack).toBe(true);
    router.setOutputAction(principal.id, { type: 'toggle-black' });
    p = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(p.isBlack).toBe(false);
    expect(p.scene?.id).toBe(BIBLE_SCENE.id);

    // Logo overlay
    router.setOutputAction(principal.id, { type: 'toggle-logo', logoAssetId: 'ja.emblema' });
    p = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(p.showLogoOverlay).toBe(true);
    expect(p.logoAssetId).toBe('ja.emblema');

    // Freeze holds previous frame (frozenScene) while allowing live content to load behind until unfrozen
    router.setOutputAction(principal.id, {
      type: 'toggle-freeze',
      frozenSnapshotUrl: 'data:image/jpeg;base64,/9j/mock-freeze',
    });
    router.publishToOutputs({ scene: VIDEO_SCENE_A, targetOutputIds: [principal.id] });
    p = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(p.isFrozen).toBe(true);
    expect(p.frozenScene?.id).toBe(BIBLE_SCENE.id);
    expect(p.frozenSnapshotUrl).toBe('data:image/jpeg;base64,/9j/mock-freeze');
    expect(p.scene?.id).toBe(VIDEO_SCENE_A.id);

    // Unfreeze reveals live scene, then Clear Program clears it
    router.setOutputAction(principal.id, { type: 'toggle-freeze' });
    p = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(p.isFrozen).toBe(false);
    expect(p.frozenScene).toBeNull();
    expect(p.frozenSnapshotUrl).toBeNull();
    expect(p.scene?.id).toBe(VIDEO_SCENE_A.id);

    router.setOutputAction(principal.id, { type: 'clear-program' });
    expect(router.getState().outputs.find((o) => o.id === principal.id)!.scene).toBeNull();
  });

  it('T16: Solo Audio plays audio over active Bible visual without replacing Program scene', () => {
    const router = new OutputRouter({ displays: DISPLAYS_3 });
    const principal = router.getState().outputs.find((o) => o.role === 'principal')!;
    router.publishToOutputs({ scene: BIBLE_SCENE, targetOutputIds: [principal.id] });

    router.controlSoloAudio({
      action: 'load',
      mediaUrl: 'ja-media://hymnal-item/h1',
      title: '001 · Cantad alegres (solo audio)',
    });

    const st = router.getState();
    expect(st.soloAudioChannel.playing).toBe(true);
    expect(st.soloAudioChannel.mediaUrl).toBe('ja-media://hymnal-item/h1');
    expect(st.outputs.find((o) => o.id === principal.id)!.scene?.id).toBe(BIBLE_SCENE.id);
  });

  it('T25: YouTube scene creates a controllable PlaybackSession (pause/play/seek/stop/progress)', () => {
    const router = new OutputRouter({ displays: DISPLAYS_3 });
    const principal = router.getState().outputs.find((o) => o.role === 'principal')!;
    const ytScene: ScenePayload = {
      id: 'scene-yt-1',
      label: 'Yo voy — Tema JA',
      type: 'youtube',
      aspectFit: 'contain',
      youtube: {
        videoId: 'pyot7PtanJ0',
        title: 'Yo voy — Tema JA',
        embedUrl: 'https://www.youtube-nocookie.com/embed/pyot7PtanJ0?rel=0&playsinline=1',
        originalUrl: 'https://www.youtube.com/watch?v=pyot7PtanJ0',
      },
    };

    router.publishToOutputs({ scene: ytScene, targetOutputIds: [principal.id] });
    const out = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(out.sessionId).toBeTruthy();

    let sess = router.getState().sessions[out.sessionId!];
    expect(sess.playing).toBe(true);
    expect(sess.lastCommand).toBe('play');

    router.reportOutputSessionProgress(principal.id, {
      sessionId: sess.id,
      currentTime: 42,
      duration: 215,
      playing: true,
    });
    sess = router.getState().sessions[out.sessionId!];
    expect(sess.currentTime).toBe(42);
    expect(sess.duration).toBe(215);

    router.controlOutputSession(principal.id, { action: 'pause' });
    sess = router.getState().sessions[out.sessionId!];
    expect(sess.playing).toBe(false);
    expect(sess.lastCommand).toBe('pause');

    router.controlOutputSession(principal.id, { action: 'seek', value: 90 });
    sess = router.getState().sessions[out.sessionId!];
    expect(sess.currentTime).toBe(90);
    expect(sess.lastCommand).toBe('seek');

    router.controlOutputSession(principal.id, { action: 'stop' });
    sess = router.getState().sessions[out.sessionId!];
    expect(sess.playing).toBe(false);
    expect(sess.currentTime).toBe(0);
    expect(sess.lastCommand).toBe('stop');
  });

  it('T27: stepLivePdfPage advances/rewinds live PowerPoint/PDF pages across outputs & respects freeze/lock', () => {
    const router = new OutputRouter({ displays: DISPLAYS_3 });
    const principal = router.getState().outputs.find((o) => o.role === 'principal')!;
    const aux = router.getState().outputs.find((o) => o.role === 'auxiliary')!;
    const pdfScene: ScenePayload = {
      id: 'pdf-pptx1-p1',
      label: 'Investidura (pág. 1/5)',
      type: 'pdf-page',
      assetId: 'pptx1',
      aspectFit: 'contain',
      pdfPage: {
        pdfUrl: 'ja-media://asset/pptx1',
        pageNumber: 1,
        totalPages: 5,
        title: 'Investidura',
      },
    };

    router.publishToOutputs({ scene: pdfScene, targetOutputIds: [principal.id, aux.id] });

    // Step next -> both outputs move to page 2 simultaneously
    router.stepLivePdfPage(principal.id, 'next');
    expect(router.getState().outputs.find((o) => o.id === principal.id)!.scene?.pdfPage?.pageNumber).toBe(2);
    expect(router.getState().outputs.find((o) => o.id === aux.id)!.scene?.pdfPage?.pageNumber).toBe(2);

    // Jump to last -> page 5, next clamps at 5
    router.stepLivePdfPage(principal.id, 'last');
    router.stepLivePdfPage(principal.id, 'next');
    expect(router.getState().outputs.find((o) => o.id === principal.id)!.scene?.pdfPage?.pageNumber).toBe(5);

    // Step prev -> page 4; first -> page 1
    router.stepLivePdfPage(principal.id, 'prev');
    expect(router.getState().outputs.find((o) => o.id === principal.id)!.scene?.pdfPage?.pageNumber).toBe(4);
    router.stepLivePdfPage(principal.id, 'first');
    expect(router.getState().outputs.find((o) => o.id === principal.id)!.scene?.pdfPage?.pageNumber).toBe(1);

    // Locked outputs block stepping until unlocked
    router.toggleOutputsLock(true);
    router.stepLivePdfPage(principal.id, 'next');
    expect(router.getState().outputs.find((o) => o.id === principal.id)!.scene?.pdfPage?.pageNumber).toBe(1);
  });

  it('T29: preserves live video session when output visibility toggles off/on and transitions to idle background on video end', () => {
    const router = new OutputRouter({
      displays: DISPLAYS_3,
      defaultIdleBackgroundAssetId: 'bg-iglesia-1',
      hymnEndBehavior: 'idle-background',
    });
    const principal = router.getState().outputs.find((o) => o.role === 'principal')!;
    expect(principal.idleBackgroundAssetId).toBe('bg-iglesia-1');

    const videoScene: ScenePayload = {
      id: 'vid-avi-1',
      label: 'Video AVI prueba',
      type: 'asset-video',
      assetId: 'asset-avi-1',
      mediaUrl: 'ja-media://asset/asset-avi-1',
      aspectFit: 'contain',
    };

    router.publishToOutputs({ scene: videoScene, targetOutputIds: [principal.id] });
    const startedOut = router.getState().outputs.find((o) => o.id === principal.id)!;
    const sessId = startedOut.sessionId!;
    expect(sessId).toBeTruthy();

    // Closing/hiding output window (set-visible: false) must NOT stop playback or clear scene!
    router.setOutputAction(principal.id, { type: 'set-visible', visible: false });
    const hiddenOut = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(hiddenOut.visible).toBe(false);
    expect(hiddenOut.scene?.id).toBe('vid-avi-1');
    expect(router.getState().sessions[sessId].playing).toBe(true);

    // Reopening output window keeps exact same running session
    router.setOutputAction(principal.id, { type: 'set-visible', visible: true });
    expect(router.getState().outputs.find((o) => o.id === principal.id)!.sessionId).toBe(sessId);

    // When video finishes -> transitions cleanly to idle background (scene: null, isBlack: false, idleBackgroundAssetId kept)
    router.reportOutputSessionProgress(principal.id, {
      sessionId: sessId,
      currentTime: 120,
      duration: 120,
      playing: false,
      ended: true,
    });
    const afterEnd = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(afterEnd.scene).toBeNull();
    expect(afterEnd.sessionId).toBeNull();
    expect(afterEnd.isBlack).toBe(false);
    expect(afterEnd.idleBackgroundAssetId).toBe('bg-iglesia-1');

    // Explicit Black shutter still works even when idle background is set
    router.setOutputAction(principal.id, { type: 'toggle-black', force: true });
    expect(router.getState().outputs.find((o) => o.id === principal.id)!.isBlack).toBe(true);
  });

  it('T32: Freeze holds captured image on screen while video plays behind with toggleable audio, then unfreezes seamlessly', () => {
    const router = new OutputRouter({ displays: DISPLAYS_3 });
    const principal = router.getState().outputs.find((o) => o.role === 'principal')!;

    // 1. Project initial Bible slide and freeze it with captured frame
    router.publishToOutputs({ scene: BIBLE_SCENE, targetOutputIds: [principal.id] });
    router.setOutputAction(principal.id, {
      type: 'toggle-freeze',
      force: true,
      frozenSnapshotUrl: 'data:image/jpeg;base64,/9j/bible-frame',
    });

    // 2. Project a video while frozen -> video starts playing with audio ON behind frozen frame
    router.publishToOutputs({ scene: VIDEO_SCENE_A, targetOutputIds: [principal.id] });
    let p = router.getState().outputs.find((o) => o.id === principal.id)!;
    const sessId = p.sessionId!;
    expect(p.isFrozen).toBe(true);
    expect(p.frozenSnapshotUrl).toBe('data:image/jpeg;base64,/9j/bible-frame');
    expect(p.frozenScene?.id).toBe(BIBLE_SCENE.id);
    expect(p.scene?.id).toBe(VIDEO_SCENE_A.id);
    expect(p.muted).toBe(false); // Audio is audible by default
    expect(router.getState().sessions[sessId].playing).toBe(true);

    // Advance clock to 15s while frozen
    router.reportOutputSessionProgress(principal.id, {
      sessionId: sessId,
      currentTime: 15,
      duration: 180,
      playing: true,
    });

    // 3. Operator can mute & unmute audio while output remains frozen
    router.setOutputAction(principal.id, { type: 'set-mute', muted: true });
    p = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(p.muted).toBe(true);
    expect(p.isFrozen).toBe(true);

    router.setOutputAction(principal.id, { type: 'set-mute', muted: false });
    p = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(p.muted).toBe(false);
    expect(p.isFrozen).toBe(true);

    // 4. Unfreeze -> reveals running video at 15s without restarting session!
    router.setOutputAction(principal.id, { type: 'toggle-freeze', force: false });
    p = router.getState().outputs.find((o) => o.id === principal.id)!;
    expect(p.isFrozen).toBe(false);
    expect(p.frozenSnapshotUrl).toBeNull();
    expect(p.frozenScene).toBeNull();
    expect(p.scene?.id).toBe(VIDEO_SCENE_A.id);
    expect(p.sessionId).toBe(sessId);
    expect(router.getState().sessions[sessId].currentTime).toBe(15);
    expect(router.getState().sessions[sessId].playing).toBe(true);
  });
});
