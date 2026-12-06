// =============================================================================
// Tests: Maestro 02 Integration Scenarios (A-CORE, A-BIB-03, A-AUD-03, X01–X17)
// =============================================================================

import { describe, expect, it } from 'vitest';
import { LOCAL_REHEARSAL_OUTPUT_ID, OutputRouter } from '../src/main/outputRouter';
import { DEFAULT_BIBLE_STYLE } from '../src/shared/utils';
import type { DisplayInfo, ScenePayload } from '../src/shared/types';

const LAPTOP_ONLY: DisplayInfo[] = [
  { id: 1, label: 'Laptop Operador', width: 1920, height: 1080, x: 0, y: 0, scaleFactor: 1.25, isPrimary: true },
];

const LAPTOP_PLUS_2: DisplayInfo[] = [
  ...LAPTOP_ONLY,
  { id: 2, label: 'HDMI Principal', width: 1920, height: 1080, x: 1920, y: 0, scaleFactor: 1, isPrimary: false },
  { id: 3, label: 'Spacedesk Auxiliar', width: 1280, height: 720, x: 3840, y: 0, scaleFactor: 1, isPrimary: false },
];

const BIBLE_GN_1_1: ScenePayload = {
  id: 'bible-gn-1-1',
  label: 'Génesis 1:1 (NTV)',
  type: 'bible',
  aspectFit: 'contain',
  bible: {
    reference: 'Génesis 1:1',
    versionName: 'NTV',
    text: 'En el principio, Dios creó los cielos y la tierra.',
    slideIndex: 0,
    totalSlides: 1,
    style: { ...DEFAULT_BIBLE_STYLE },
  },
};

const IMG_SCENE: ScenePayload = {
  id: 'img-banner',
  label: 'Bienvenida Sábado',
  type: 'asset-image',
  mediaUrl: 'ja-media://asset/img1',
  aspectFit: 'contain',
};

const VIDEO_1: ScenePayload = {
  id: 'vid-1',
  label: 'Himno 001',
  type: 'asset-video',
  mediaUrl: 'ja-media://hymnal-item/1',
  aspectFit: 'contain',
};

const VIDEO_2: ScenePayload = {
  id: 'vid-2',
  label: 'Himno 002',
  type: 'asset-video',
  mediaUrl: 'ja-media://hymnal-item/2',
  aspectFit: 'contain',
};

describe('Maestro 02 — Escenarios críticos CORE, BIB, AUD y X01–X17', () => {
  it('A-CORE-02 & A-CORE-03 & X09: laptop sola opera Programa local y conectar HDMI NUNCA autoemite', () => {
    const router = new OutputRouter({ displays: LAPTOP_ONLY });
    let st = router.getState();

    // Local Program exists, is marked isLocalProgram: true, and does NOT count as a physical projector
    const physicalProjectors = st.outputs.filter((o) => !o.isLocalProgram && o.role !== 'operator');
    expect(physicalProjectors).toHaveLength(0);
    const localOut = st.outputs.find((o) => o.id === LOCAL_REHEARSAL_OUTPUT_ID)!;
    expect(localOut.isLocalProgram).toBe(true);
    expect(localOut.label).toContain('Programa local');

    // Publish Bible to local program while rehearsing on laptop
    router.publishToOutputs({ scene: BIBLE_GN_1_1, targetOutputIds: [localOut.id] });
    expect(router.getState().outputs.find((o) => o.id === localOut.id)!.scene?.id).toBe(BIBLE_GN_1_1.id);

    // Plug in physical HDMI + Spacedesk during rehearsal -> NEVER auto-emit to newly connected displays!
    router.reconcileDisplays(LAPTOP_PLUS_2);
    st = router.getState();
    const hdmi = st.outputs.find((o) => o.displayId === 2)!;
    const aux = st.outputs.find((o) => o.displayId === 3)!;
    expect(hdmi.scene).toBeNull();
    expect(aux.scene).toBeNull();
  });

  it('A-CORE-04: Bloquear salidas impide emisiones y efectos públicos; desbloquear NO dispara emisión pendiente', () => {
    const router = new OutputRouter({ displays: LAPTOP_PLUS_2 });
    const hdmi = router.getState().outputs.find((o) => o.displayId === 2)!;

    router.publishToOutputs({ scene: BIBLE_GN_1_1, targetOutputIds: [hdmi.id] });
    router.toggleOutputsLock(true);
    expect(router.getState().outputsLocked).toBe(true);

    // Preview still works while locked
    router.setPreviewScene(IMG_SCENE);
    expect(router.getState().previewScene?.id).toBe(IMG_SCENE.id);

    // Publish and Negro are BLOCKED on physical output
    router.publishToOutputs({ scene: IMG_SCENE, targetOutputIds: [hdmi.id] });
    router.setOutputAction(hdmi.id, { type: 'toggle-black' });
    let hdmiState = router.getState().outputs.find((o) => o.id === hdmi.id)!;
    expect(hdmiState.scene?.id).toBe(BIBLE_GN_1_1.id);
    expect(hdmiState.isBlack).toBe(false);

    // Unlocking NEVER fires the previously attempted IMG_SCENE
    router.toggleOutputsLock(false);
    hdmiState = router.getState().outputs.find((o) => o.id === hdmi.id)!;
    expect(hdmiState.scene?.id).toBe(BIBLE_GN_1_1.id);
  });

  it('CORE-04: con pantallas físicas disponibles y NINGUNA marcada, Proyectar NO sustituye silenciosamente', () => {
    const router = new OutputRouter({ displays: LAPTOP_PLUS_2 });
    router.setSelectedTargetOutputs([]);
    router.setPreviewScene(BIBLE_GN_1_1);
    const st = router.publishToOutputs();
    expect(st.lastError).toBeTruthy();
    expect(st.outputs.every((o) => o.scene === null)).toBe(true);
  });

  it('A-BIB-03: Aplicar apariencia a Programa actualiza SOLO si el pasaje al aire coincide exactamente', () => {
    const router = new OutputRouter({ displays: LAPTOP_PLUS_2 });
    const hdmi = router.getState().outputs.find((o) => o.displayId === 2)!;
    router.publishToOutputs({ scene: BIBLE_GN_1_1, targetOutputIds: [hdmi.id] });

    const updatedStyle = { ...DEFAULT_BIBLE_STYLE, plateOpacity: 0.4, textColor: '#FFFFCC', textShadow: true };

    // Wrong passage -> rejected without touching Program!
    let st = router.applyBibleStyleToOutput(hdmi.id, 'Rut 2:1', updatedStyle);
    expect(st.lastError).toContain('Génesis 1:1');
    expect(st.outputs.find((o) => o.id === hdmi.id)!.scene?.bible?.style?.plateOpacity).toBe(
      DEFAULT_BIBLE_STYLE.plateOpacity
    );

    // Exact same passage -> updates appearance cleanly without changing passage!
    st = router.applyBibleStyleToOutput(hdmi.id, 'Génesis 1:1', updatedStyle);
    expect(st.lastError).toBeNull();
    expect(st.outputs.find((o) => o.id === hdmi.id)!.scene?.bible?.style?.plateOpacity).toBe(0.4);
    expect(st.outputs.find((o) => o.id === hdmi.id)!.scene?.bible?.style?.textShadow).toBe(true);
  });

  it('A-AUD-03: Solo audio silencia video público con política pause y NO restaura audio si el video cambió', () => {
    const router = new OutputRouter({ displays: LAPTOP_PLUS_2, bgmDuckPolicy: 'pause' });
    const hdmi = router.getState().outputs.find((o) => o.displayId === 2)!;

    // 1) Start VIDEO_1 on Principal (unmuted)
    router.publishToOutputs({ scene: VIDEO_1, targetOutputIds: [hdmi.id] });
    expect(router.getState().outputs.find((o) => o.id === hdmi.id)!.muted).toBe(false);

    // 2) Start Solo Audio -> temporarily mutes VIDEO_1 while preserving video visual/session
    router.controlSoloAudio({ action: 'load', mediaUrl: 'ja-media://asset/bgm1', title: 'Fondo' });
    expect(router.getState().outputs.find((o) => o.id === hdmi.id)!.muted).toBe(true);

    // 3) Operator switches Principal to VIDEO_2 AND mutes it intentionally, then stops Solo Audio:
    // Old VIDEO_1 session MUST NOT be revived!
    router.publishToOutputs({ scene: VIDEO_2, targetOutputIds: [hdmi.id] });
    router.setOutputAction(hdmi.id, { type: 'set-mute', muted: true });
    router.controlSoloAudio({ action: 'stop' });
    expect(router.getState().outputs.find((o) => o.id === hdmi.id)!.muted).toBe(true);
    expect(router.getState().outputs.find((o) => o.id === hdmi.id)!.scene?.id).toBe(VIDEO_2.id);
  });

  it('X12: proyectar imagen sobre pasaje bíblico en A retira texto residual solo en A manteniendo B intacto', () => {
    const router = new OutputRouter({ displays: LAPTOP_PLUS_2 });
    const hdmi = router.getState().outputs.find((o) => o.displayId === 2)!;
    const aux = router.getState().outputs.find((o) => o.displayId === 3)!;

    router.publishToOutputs({ scene: BIBLE_GN_1_1, targetOutputIds: [hdmi.id, aux.id] });
    router.setOutputAction(hdmi.id, { type: 'clear-text' });
    router.publishToOutputs({ scene: IMG_SCENE, targetOutputIds: [hdmi.id] });

    const st = router.getState();
    const outA = st.outputs.find((o) => o.id === hdmi.id)!;
    const outB = st.outputs.find((o) => o.id === aux.id)!;

    expect(outA.scene?.type).toBe('asset-image');
    expect(outA.textCleared).toBe(false);
    expect(outB.scene?.type).toBe('bible');
    expect(outB.scene?.bible?.reference).toBe('Génesis 1:1');
  });
});
