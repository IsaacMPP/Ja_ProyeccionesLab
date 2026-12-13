// =============================================================================
// JA PROYECCIONES LAB — Responsive Resizable Upper Stage (FreeShow-fluid JA Console)
// - Fluid 100% responsive layout across 1024px..2560px & Windows 100-150% DPI
// - Draggable bottom resize handle + quick S / M / L presets (saved per PC)
// - Multipantalla docks as 4th column on wide displays & opens as a clean
//   collapsible drawer on compact displays (giving Preview/Live full breathing room)
// =============================================================================

import React, { useEffect, useRef, useState } from 'react';
import type { Asset, LiveState, OutputState } from '../../shared/types';
import { formatDurationSeconds } from '../../shared/utils';
import { SceneRenderer, type PreviewYouTubeCommand } from '../../projection/SceneRenderer';
import { buildAssetMediaUrl } from '../sceneBuilder';
import jaLogoOficial from '../assets/ja-logo-oficial.png';

export type StageSizePreset = 'compact' | 'normal' | 'large';

interface Props {
  liveState: LiveState;
  assetsById: Map<string, Asset>;
  defaultLogoAssetId: string | null;
  stageHeight: number;
  onChangeStageHeight: (px: number) => void;
  onApplyPreset: (preset: StageSizePreset) => void;
  multipantallaPinned: boolean;
  onToggleMultipantallaPinned: () => void;
  multipantallaDrawerOpen: boolean;
  onCloseMultipantallaDrawer: () => void;
  onOpenMultipantallaDrawer: () => void;
  onBlackAllOutputs: () => void;
  onNotify: (msg: string) => void;
}

export const MonitorsAndOutputsBar: React.FC<Props> = ({
  liveState,
  assetsById,
  defaultLogoAssetId,
  stageHeight,
  onChangeStageHeight,
  onApplyPreset,
  multipantallaPinned,
  onToggleMultipantallaPinned,
  multipantallaDrawerOpen,
  onCloseMultipantallaDrawer,
  onOpenMultipantallaDrawer,
  onBlackAllOutputs,
  onNotify,
}) => {
  // Strictly local Preview transport state (T03 / CORE-02: NEVER affects Program!)
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const [previewLocalMuted, setPreviewLocalMuted] = useState(true);
  const [previewProgress, setPreviewProgress] = useState({ currentTime: 0, duration: 0, playing: false });
  const [previewYouTubeActive, setPreviewYouTubeActive] = useState(false);
  const [previewYouTubeCmd, setPreviewYouTubeCmd] = useState<PreviewYouTubeCommand | null>(null);
  // CORE-03: Ampliar monitor inside console (Esc closes, NEVER takes over physical display)
  const [expandedMonitor, setExpandedMonitor] = useState<'preview' | 'program' | null>(null);
  const [isDraggingSplitter, setIsDraggingSplitter] = useState(false);

  useEffect(() => {
    setPreviewProgress({ currentTime: 0, duration: 0, playing: false });
    setPreviewYouTubeActive(false);
    setPreviewYouTubeCmd(null);
  }, [liveState.previewScene?.id]);

  useEffect(() => {
    if (!expandedMonitor && !multipantallaDrawerOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (expandedMonitor) setExpandedMonitor(null);
        else if (multipantallaDrawerOpen) onCloseMultipantallaDrawer();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [expandedMonitor, multipantallaDrawerOpen, onCloseMultipantallaDrawer]);

  // Smooth vertical resize handle for the top stage (min 222px so ALL switcher buttons stay 100% visible!)
  const startStageResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = stageHeight;
    setIsDraggingSplitter(true);
    const onMove = (ev: MouseEvent) => {
      const minH = window.innerHeight <= 820 ? 184 : 222;
      const maxH = Math.max(240, Math.round(window.innerHeight * 0.54));
      const next = Math.min(maxH, Math.max(minH, startH + (ev.clientY - startY)));
      onChangeStageHeight(next);
    };
    const onUp = () => {
      setIsDraggingSplitter(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const inspectedOutput: OutputState | undefined =
    liveState.outputs.find((o) => o.id === liveState.inspectedOutputId) ??
    liveState.outputs.find((o) => o.role === 'principal') ??
    liveState.outputs[0];

  const physicalProjectionOutputs = liveState.outputs.filter(
    (o) => !o.isLocalProgram && o.role !== 'operator' && o.connected
  );
  const localProgramOutput = liveState.outputs.find((o) => o.isLocalProgram);
  const principalOutput = liveState.outputs.find((o) => o.role === 'principal');
  const inspectedSession =
    inspectedOutput?.sessionId ? liveState.sessions[inspectedOutput.sessionId] ?? null : null;

  const effectiveLogoId = inspectedOutput?.logoAssetId ?? defaultLogoAssetId;
  const logoAsset = effectiveLogoId ? assetsById.get(effectiveLogoId) : undefined;
  const logoUrl =
    logoAsset?.status === 'available' ? buildAssetMediaUrl(logoAsset.id) : jaLogoOficial;
  const logoMediaType: 'image' | 'video' =
    logoAsset?.status === 'available' && logoAsset.mediaType === 'video'
      ? 'video'
      : inspectedOutput?.logoMediaType === 'video'
      ? 'video'
      : 'image';

  const effectiveIdleBgId = inspectedOutput?.idleBackgroundAssetId ?? null;
  const idleBgAsset = effectiveIdleBgId ? assetsById.get(effectiveIdleBgId) : undefined;
  const idleBackgroundUrl =
    effectiveIdleBgId && (!idleBgAsset || idleBgAsset.status === 'available')
      ? buildAssetMediaUrl(effectiveIdleBgId)
      : null;
  const idleBackgroundMediaType: 'image' | 'video' =
    idleBgAsset?.mediaType === 'video' || inspectedOutput?.idleBackgroundMediaType === 'video'
      ? 'video'
      : 'image';

  const isPreviewVideo = liveState.previewScene?.type === 'asset-video';
  const isPreviewYouTube = liveState.previewScene?.type === 'youtube';
  const isPreviewPlayable = isPreviewVideo || isPreviewYouTube;
  const hasPreview = Boolean(liveState.previewScene);
  const isLocalOnlyMode = physicalProjectionOutputs.length === 0 && Boolean(localProgramOutput);

  const sendPreviewYouTubeCmd = (
    action: PreviewYouTubeCommand['action'],
    value?: number
  ) => {
    setPreviewYouTubeCmd((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      action,
      value,
    }));
  };

  const togglePreviewPlay = () => {
    if (isPreviewYouTube) {
      if (!previewYouTubeActive) {
        setPreviewYouTubeActive(true);
      }
      sendPreviewYouTubeCmd(previewProgress.playing ? 'pause' : 'play');
      setPreviewProgress((p) => ({ ...p, playing: !p.playing }));
      return;
    }
    const el = previewVideoRef.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  };

  const stopPreviewPlayback = () => {
    if (isPreviewYouTube) {
      sendPreviewYouTubeCmd('stop');
      setPreviewProgress((p) => ({ ...p, currentTime: 0, playing: false }));
      return;
    }
    const el = previewVideoRef.current;
    if (!el) return;
    el.pause();
    el.currentTime = 0;
    setPreviewProgress((p) => ({ ...p, currentTime: 0, playing: false }));
  };

  const seekPreview = (sec: number) => {
    if (isPreviewYouTube) {
      if (!previewYouTubeActive) setPreviewYouTubeActive(true);
      sendPreviewYouTubeCmd('seek', sec);
      return;
    }
    const el = previewVideoRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, sec);
  };

  const toggleProgramPlayPause = () => {
    if (!inspectedOutput || !inspectedSession) return;
    void window.jaProyecciones.controlOutputSession(inspectedOutput.id, {
      action: inspectedSession.playing ? 'pause' : 'play',
    });
  };

  const toggleTargetOutput = (outputId: string) => {
    const current = new Set(liveState.selectedTargetOutputIds);
    if (current.has(outputId)) current.delete(outputId);
    else current.add(outputId);
    void window.jaProyecciones.setSelectedTargetOutputs(Array.from(current));
  };

  const handlePublish = async (transitionOverride?: number) => {
    if (!liveState.previewScene) {
      onNotify('Primero prepara una escena en Vista Previa.');
      return;
    }
    if (liveState.outputsLocked && !isLocalOnlyMode) {
      onNotify('Salidas públicas bloqueadas: desbloquea el candado para emitir.');
      return;
    }
    // CORE-04: When physical displays exist and none is marked, NEVER silently substitute Programa local!
    if (physicalProjectionOutputs.length > 0 && liveState.selectedTargetOutputIds.length === 0) {
      onNotify('Marca al menos una pantalla destino en Multipantalla antes de proyectar.');
      return;
    }
    const targets =
      liveState.selectedTargetOutputIds.length > 0
        ? liveState.selectedTargetOutputIds
        : isLocalOnlyMode && localProgramOutput
        ? [localProgramOutput.id]
        : [];
    const next = await window.jaProyecciones.publishToOutputs({
      scene: liveState.previewScene,
      targetOutputIds: targets,
      transitionMs: transitionOverride ?? liveState.transitionMs,
    });
    if (next.lastError) onNotify(next.lastError);
  };

  const handleResetOverlays = async () => {
    if (!inspectedOutput || inspectedOutput.role === 'operator') return;
    if (inspectedOutput.isBlack) {
      await window.jaProyecciones.setOutputAction(inspectedOutput.id, { type: 'toggle-black' });
    }
    if (inspectedOutput.isFrozen) {
      await window.jaProyecciones.setOutputAction(inspectedOutput.id, { type: 'toggle-freeze' });
    }
    if (inspectedOutput.textCleared) {
      await window.jaProyecciones.setOutputAction(inspectedOutput.id, { type: 'clear-text' });
    }
    if (inspectedOutput.showLogoOverlay) {
      await window.jaProyecciones.setOutputAction(inspectedOutput.id, { type: 'toggle-logo' });
    }
    onNotify('Capas de salida restablecidas (Negro / Congelar / Texto / Logo).');
  };

  const roleLabel = (out: OutputState) => {
    if (out.isLocalProgram) return 'Programa local';
    return out.role === 'operator' ? 'Operador' : out.role === 'principal' ? 'Principal JA' : 'Auxiliar';
  };

  const quickOutputs = liveState.outputs.filter((o) => o.role !== 'operator');
  const programPillLabel = inspectedOutput?.isLocalProgram
    ? 'Programa · Local'
    : inspectedOutput?.visible
    ? `En vivo · ${roleLabel(inspectedOutput)}`
    : inspectedOutput
    ? `Programa · ${roleLabel(inspectedOutput)}`
    : 'Sin salida';

  const renderMultipantallaContent = (inDrawer: boolean) => (
    <>
      <div className="outputs-deck-header">
        <span className="multipantalla-title">
          🖥 Multipantalla
          <span className="badge badge-ja-blue" style={{ marginLeft: 4 }}>
            {physicalProjectionOutputs.length > 0
              ? `${physicalProjectionOutputs.length} ext.`
              : 'Local'}
          </span>
        </span>
        <div className="row" style={{ gap: 4 }}>
          <button
            className="btn btn-xs"
            disabled={physicalProjectionOutputs.length === 0}
            onClick={() => void window.jaProyecciones.identifyDisplays()}
            title="Mostrar número identificador temporal en proyectores físicos"
          >
            ID
          </button>
          <button
            className="btn btn-xs btn-live"
            disabled={physicalProjectionOutputs.length === 0}
            onClick={() => void window.jaProyecciones.openAllProjectionOutputs()}
            title="Abrir ventanas de proyección en monitores físicos"
          >
            Abrir
          </button>
          <button
            className="btn btn-xs"
            disabled={physicalProjectionOutputs.length === 0}
            onClick={() => {
              const allIds = physicalProjectionOutputs.map((o) => o.id);
              void window.jaProyecciones.setSelectedTargetOutputs(allIds);
              onNotify(`Destinos marcados: ${allIds.length} proyector(es) físico(s).`);
            }}
            title="Marcar todos los proyectores físicos conectados como destino"
          >
            Todas
          </button>
          {inDrawer ? (
            <button className="btn btn-xs" onClick={onCloseMultipantallaDrawer} title="Cerrar panel">
              ✕
            </button>
          ) : (
            <button
              className="btn btn-xs btn-ghost"
              onClick={onToggleMultipantallaPinned}
              title="Ocultar columna Multipantalla para agrandar Vista Previa y En Vivo"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="outputs-cards-scroll">
        {liveState.outputs.map((out) => {
          const isInspected = out.id === inspectedOutput?.id;
          const isTarget = liveState.selectedTargetOutputIds.includes(out.id);
          const isOperator = out.role === 'operator';
          const canTransferToPrincipal =
            !isOperator &&
            !out.isLocalProgram &&
            out.role === 'auxiliary' &&
            principalOutput &&
            !principalOutput.isLocalProgram &&
            Boolean(out.scene);

          return (
            <div
              key={out.id}
              className={`output-card ${isInspected ? 'is-inspected' : ''} ${
                isOperator ? 'is-operator' : ''
              }`}
              onClick={() => {
                if (!isOperator) void window.jaProyecciones.inspectOutput(out.id);
              }}
            >
              <div className="output-card-top">
                <span className="output-card-title" title={out.label}>
                  {out.label}
                </span>
                <span
                  className={`badge ${
                    out.isLocalProgram
                      ? 'badge-gold'
                      : out.role === 'principal'
                      ? 'badge-live'
                      : out.role === 'auxiliary'
                      ? 'badge-info'
                      : ''
                  }`}
                >
                  {roleLabel(out)}
                </span>
              </div>

              <div className="output-card-meta">
                <span>
                  {out.width}×{out.height} ·{' '}
                  {out.isLocalProgram
                    ? 'Ensayo interno'
                    : out.connected
                    ? out.visible
                      ? 'Abierta'
                      : 'Conectada'
                    : 'Desconectada'}
                </span>
                <span>{out.muted ? '🔇' : '🔊'}</span>
              </div>

              <div
                style={{
                  fontSize: 10.5,
                  color: out.scene ? 'var(--text-secondary)' : 'var(--text-muted)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={out.scene?.label ?? 'Sin contenido'}
              >
                {isOperator
                  ? 'Protegida (consola del operador)'
                  : out.isBlack
                  ? '■ En negro'
                  : out.scene?.label ?? 'Sin señal'}
              </div>

              {!isOperator && (
                <div className="output-card-actions" onClick={(e) => e.stopPropagation()}>
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 10.5,
                      cursor: 'pointer',
                    }}
                    title="Incluir como destino de Proyectar"
                  >
                    <input
                      type="checkbox"
                      checked={isTarget}
                      onChange={() => toggleTargetOutput(out.id)}
                    />
                    Destino
                  </label>

                  <button
                    className="btn btn-xs"
                    onClick={() =>
                      out.visible
                        ? void window.jaProyecciones.closeOutputWindow(out.id)
                        : void window.jaProyecciones.openOutputWindow(out.id)
                    }
                  >
                    {out.visible ? 'Cerrar' : out.isLocalProgram ? 'Ventana ensayo' : 'Abrir'}
                  </button>

                  <button
                    className={`btn btn-xs ${out.loop ? 'btn-active-toggle' : ''}`}
                    onClick={() =>
                      void window.jaProyecciones.setOutputAction(out.id, {
                        type: 'set-loop',
                        loop: !out.loop,
                      })
                    }
                    title="Bucle independiente de esta salida"
                  >
                    🔁
                  </button>

                  {canTransferToPrincipal && principalOutput && (
                    <button
                      className="btn btn-xs btn-primary"
                      onClick={() =>
                        void window.jaProyecciones.transferOutputContent(out.id, principalOutput.id)
                      }
                      title="Transferir contenido de esta Auxiliar a Principal JA"
                    >
                      → Principal
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );

  return (
    <>
      <div className="stage-wrapper">
        <section
          className={`upper-console-strip ${multipantallaPinned ? 'with-multipantalla' : 'without-multipantalla'}`}
          style={{ height: `${stageHeight}px` }}
          aria-label="Monitores Vista Previa, Puente de Control, En Vivo y Multipantalla"
        >
          {/* 1) VISTA PREVIA — EXACT 16:9 MONITOR WITH CLEAN HEADER ABOVE CANVAS */}
          <div className="monitor-card monitor-preview-card">
            <div className="monitor-header-bar">
              <span className="monitor-pill monitor-pill-preview">
                <span className="pill-dot" /> Vista previa
              </span>
              <span
                className="monitor-scene-tag"
                title={liveState.previewScene?.label ?? 'Selecciona un recurso para preparar Vista previa'}
              >
                {liveState.previewScene?.label ?? 'Sin escena preparada'}
              </span>
              <button
                className="monitor-expand-btn"
                onClick={() => setExpandedMonitor('preview')}
                title="Ampliar Vista Previa en consola (Esc para cerrar)"
              >
                ⛶
              </button>
            </div>
            <div className="monitor-stage-outer">
              <div
                className="monitor-stage-wrap is-preview"
                style={{ cursor: isPreviewPlayable ? 'pointer' : 'default' }}
                onClick={() => {
                  if (isPreviewVideo) togglePreviewPlay();
                }}
              >
                <SceneRenderer
                  scene={liveState.previewScene}
                  isPrivatePreview={true}
                  isPublicOutput={false}
                  previewLocalMuted={previewLocalMuted}
                  previewVideoRef={previewVideoRef}
                  previewYouTubeActive={previewYouTubeActive}
                  previewYouTubeCommand={previewYouTubeCmd}
                  onActivatePreviewYouTube={() => {
                    setPreviewYouTubeActive(true);
                    setPreviewProgress((p) => ({ ...p, playing: true }));
                  }}
                  onPreviewTimeUpdate={setPreviewProgress}
                />
              </div>
            </div>

            <div className="monitor-transport-row">
              <button
                className="btn btn-xs"
                disabled={!isPreviewPlayable}
                onClick={togglePreviewPlay}
                title="Reproducir/Pausar solo en Vista Previa (no afecta Programa)"
              >
                {previewProgress.playing ? '⏸' : '▶'}
              </button>
              <button
                className="btn btn-xs"
                disabled={!isPreviewPlayable}
                onClick={stopPreviewPlayback}
                title="Detener y volver al inicio en Vista Previa"
              >
                ⏹
              </button>
              <span className="mono monitor-time">
                {formatDurationSeconds(previewProgress.currentTime)} / {formatDurationSeconds(previewProgress.duration)}
              </span>
              <input
                type="range"
                className="range-slider"
                style={{ flex: 1, minWidth: 40 }}
                min={0}
                max={Math.max(1, previewProgress.duration || 1)}
                step={0.5}
                disabled={!isPreviewPlayable || previewProgress.duration <= 0}
                value={Math.min(previewProgress.currentTime, Math.max(1, previewProgress.duration || 1))}
                onChange={(e) => seekPreview(Number(e.target.value))}
                aria-label="Avance local de Vista Previa"
              />
              <button
                className={`btn btn-xs ${!previewLocalMuted ? 'btn-active-toggle' : ''}`}
                disabled={!isPreviewPlayable}
                onClick={() => setPreviewLocalMuted((v) => !v)}
                title="Escucha local solo en consola (no afecta Programa)"
              >
                {previewLocalMuted ? '🔇' : '🎧'}
              </button>
            </div>
          </div>

          {/* 2) PUENTE DE CONTROL — STACKED SWITCHER COLUMN */}
          <div className="control-bridge">
            <button
              className="btn btn-ja-play bridge-action-main"
              disabled={!hasPreview || (liveState.outputsLocked && !isLocalOnlyMode)}
              onClick={() => void handlePublish()}
              title={
                liveState.outputsLocked
                  ? 'Salidas bloqueadas: desbloquea para proyectar'
                  : isLocalOnlyMode
                  ? 'Publicar en Programa local · sin emisión externa (F9)'
                  : 'Publicar Vista Previa en pantallas destino marcadas (F9)'
              }
            >
              <span>▶</span>
              <span>{isLocalOnlyMode ? 'Proyectar local' : 'Proyectar (F9)'}</span>
            </button>

            <div className="bridge-grid-2">
              <button
                className={`btn bridge-action-sub ${liveState.transitionMs === 0 ? 'btn-active-toggle' : ''}`}
                onClick={() => void window.jaProyecciones.setTransitionMs(0)}
                title="Corte inmediato (0 ms)"
              >
                ✂ Cortar
              </button>
              <button
                className={`btn bridge-action-sub ${liveState.transitionMs > 0 ? 'btn-active-toggle' : ''}`}
                onClick={() => void window.jaProyecciones.setTransitionMs(500)}
                title="Fundido suave entre escenas (500 ms)"
              >
                ◐ Fundido
              </button>
            </div>

            <div className="bridge-grid-2">
              <button
                className={`btn bridge-action-sub ${inspectedOutput?.isBlack ? 'btn-danger-solid' : ''}`}
                disabled={!inspectedOutput || inspectedOutput.role === 'operator'}
                onClick={() =>
                  inspectedOutput &&
                  void window.jaProyecciones.setOutputAction(inspectedOutput.id, { type: 'toggle-black' })
                }
                title="Pantalla negra reversible en salida inspeccionada (F10)"
              >
                🖥 {inspectedOutput?.isBlack ? 'Negro ON' : 'Negro'}
              </button>
              <button
                className={`btn bridge-action-sub ${
                  quickOutputs.length > 0 && quickOutputs.every((o) => o.isBlack) ? 'btn-danger-solid' : ''
                }`}
                disabled={quickOutputs.length === 0}
                onClick={onBlackAllOutputs}
                title="Emergencia: poner en NEGRO TODAS las pantallas de proyección a la vez (Shift+F10)"
              >
                ⬛ Todas
              </button>
            </div>

            <button
              className={`btn bridge-action-row ${inspectedOutput?.showLogoOverlay ? 'btn-active-toggle' : ''}`}
              disabled={!inspectedOutput || inspectedOutput.role === 'operator'}
              onClick={() =>
                inspectedOutput &&
                void window.jaProyecciones.setOutputAction(inspectedOutput.id, {
                  type: 'toggle-logo',
                  logoAssetId: defaultLogoAssetId,
                })
              }
              title="Mostrar/ocultar Logo oficial JA en salida"
            >
              <span>✦</span>
              <span>Logo JA</span>
            </button>

            <button
              className={`btn bridge-action-row ${inspectedOutput?.textCleared ? 'btn-warn' : ''}`}
              disabled={!inspectedOutput || inspectedOutput.role === 'operator'}
              onClick={() =>
                inspectedOutput &&
                void window.jaProyecciones.setOutputAction(inspectedOutput.id, { type: 'clear-text' })
              }
              title="Ocultar solo texto conservando fondo y audio"
            >
              <span style={{ fontWeight: 800 }}>T</span>
              <span>Limpiar texto</span>
            </button>

            <div className="bridge-grid-2">
              <button
                className={`btn bridge-action-sub ${inspectedOutput?.isFrozen ? 'btn-warn' : ''}`}
                disabled={!inspectedOutput || inspectedOutput.role === 'operator'}
                onClick={async () => {
                  if (!inspectedOutput) return;
                  const wasFrozen = inspectedOutput.isFrozen;
                  await window.jaProyecciones.setOutputAction(inspectedOutput.id, {
                    type: 'toggle-freeze',
                  });
                  onNotify(
                    wasFrozen
                      ? `Salida «${inspectedOutput.label}» descongelada: mostrando contenido en vivo.`
                      : `Salida «${inspectedOutput.label}» congelada: puedes cargar o reproducir contenido detrás y controlar su audio.`
                  );
                }}
                title={
                  inspectedOutput?.isFrozen
                    ? 'Descongelar salida y revelar el contenido cargado detrás con fundido'
                    : 'Congelar imagen actual en el proyector mientras cargas o reproduces contenido detrás'
                }
              >
                {inspectedOutput?.isFrozen ? '❄ Descong.' : '❄ Cong.'}
              </button>
              <button
                className={`btn bridge-action-sub ${liveState.outputsLocked ? 'btn-danger-solid' : ''}`}
                onClick={async () => {
                  const next = await window.jaProyecciones.toggleOutputsLock();
                  onNotify(
                    next.outputsLocked
                      ? 'Salidas públicas bloqueadas (Vista Previa sigue activa).'
                      : 'Salidas públicas desbloqueadas (no se emitió ningún cambio pendiente).'
                  );
                }}
                title="CORE-03: Bloquear salidas públicas contra emisiones accidentales"
              >
                {liveState.outputsLocked ? '🔒 Bloq.' : '🔓 Bloq.'}
              </button>
            </div>

            <button
              className="btn bridge-action-row btn-danger"
              disabled={!inspectedOutput || inspectedOutput.role === 'operator'}
              onClick={() =>
                inspectedOutput &&
                void window.jaProyecciones.setOutputAction(inspectedOutput.id, { type: 'clear-program' })
              }
              title="Limpiar Programa de la salida inspeccionada"
            >
              <span>✕</span>
              <span>Limpiar</span>
            </button>
          </div>

          {/* 3) PROGRAMA / EN VIVO — EXACT 16:9 MONITOR WITH CLEAN HEADER ABOVE CANVAS */}
          <div className="monitor-card monitor-program-card">
            <div className="monitor-header-bar">
              <span className={`monitor-pill ${inspectedOutput?.visible ? 'monitor-pill-live' : 'monitor-pill-local'}`}>
                <span className="pill-dot" /> {programPillLabel}
              </span>
              <div className="row" style={{ gap: 4, minWidth: 0, overflow: 'hidden', flex: 1, justifyContent: 'center' }}>
                {inspectedOutput?.isFrozen && <span className="badge badge-warn">❄ Congelado</span>}
                {inspectedOutput?.isBlack && <span className="badge badge-danger">Negro</span>}
                {inspectedOutput?.scene?.label && (
                  <span className="monitor-scene-tag" style={{ maxWidth: '100%' }} title={inspectedOutput.scene.label}>
                    {inspectedOutput.scene.label}
                  </span>
                )}
              </div>
              <button
                className="monitor-expand-btn"
                onClick={() => setExpandedMonitor('program')}
                title="Ampliar Programa en consola (Esc para cerrar)"
              >
                ⛶
              </button>
            </div>
            <div className="monitor-stage-outer">
              <div
                className={`monitor-stage-wrap is-program ${inspectedOutput?.visible ? 'is-live-on-air' : ''}`}
                style={{ cursor: inspectedSession ? 'pointer' : 'default' }}
                onClick={() => {
                  if (inspectedSession) toggleProgramPlayPause();
                }}
                title={
                  inspectedSession
                    ? inspectedSession.playing
                      ? 'Clic para pausar video en salida'
                      : 'Clic para reanudar video en salida'
                    : undefined
                }
              >
                <SceneRenderer
                  scene={inspectedOutput?.scene ?? null}
                  isBlack={inspectedOutput?.isBlack}
                  textCleared={inspectedOutput?.textCleared}
                  showLogoOverlay={inspectedOutput?.showLogoOverlay}
                  logoUrl={logoUrl}
                  logoMediaType={logoMediaType}
                  idleBackgroundUrl={idleBackgroundUrl}
                  idleBackgroundMediaType={idleBackgroundMediaType}
                  isPublicOutput={false}
                  programOutputVisible={Boolean(inspectedOutput?.visible)}
                  isPrivatePreview={false}
                  transitionMs={inspectedOutput?.transitionMs ?? liveState.transitionMs}
                  session={inspectedSession}
                  outputLoop={inspectedOutput?.loop}
                  onSessionProgress={(data) => {
                    if (inspectedOutput && !inspectedOutput.visible) {
                      window.jaProyecciones.reportOutputProgress(inspectedOutput.id, data);
                    }
                  }}
                />

                {/* Operator Freeze HUD: live scene runs behind while public sees frozen frame */}
                {inspectedOutput?.isFrozen && (
                  <>
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        position: 'absolute',
                        left: 8,
                        bottom: 8,
                        zIndex: 30,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '4px 8px',
                        borderRadius: 8,
                        background: 'rgba(10, 22, 44, 0.9)',
                        border: '1px solid rgba(250, 204, 21, 0.72)',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                        flexWrap: 'wrap',
                        maxWidth: '68%',
                      }}
                    >
                      <span style={{ fontSize: 10.5, fontWeight: 700, color: '#FACC15' }}>
                        ❄ Público congelado
                      </span>
                      <button
                        className={`btn btn-xs ${inspectedOutput.muted ? 'btn-danger' : ''}`}
                        style={{ padding: '2px 6px', fontSize: 10.5 }}
                        onClick={() =>
                          void window.jaProyecciones.setOutputAction(inspectedOutput.id, {
                            type: 'set-mute',
                            muted: !inspectedOutput.muted,
                          })
                        }
                        title={
                          inspectedOutput.muted
                            ? 'El audio está silenciado; clic para activarlo mientras sigue congelado'
                            : 'El audio está activo; clic para mutearlo mientras sigue congelado'
                        }
                      >
                        {inspectedOutput.muted ? '🔇 Muteado' : '🔊 Audio ON'}
                      </button>
                      <button
                        className="btn btn-xs btn-primary"
                        style={{ padding: '2px 7px', fontSize: 10.5 }}
                        onClick={async () => {
                          await window.jaProyecciones.setOutputAction(inspectedOutput.id, {
                            type: 'toggle-freeze',
                            force: false,
                          });
                          onNotify(`Salida «${inspectedOutput.label}» descongelada.`);
                        }}
                        title="Descongelar y mostrar al público el contenido que está corriendo detrás"
                      >
                        Descongelar
                      </button>
                    </div>

                    <div
                      onClick={(e) => e.stopPropagation()}
                      title="Imagen fija que está viendo el público actualmente"
                      style={{
                        position: 'absolute',
                        right: 8,
                        bottom: 8,
                        width: '27%',
                        minWidth: 78,
                        maxWidth: 148,
                        aspectRatio: '16 / 9',
                        zIndex: 30,
                        borderRadius: 6,
                        overflow: 'hidden',
                        border: '2px solid #FACC15',
                        background: '#000',
                        boxShadow: '0 4px 14px rgba(0,0,0,0.65)',
                        pointerEvents: 'none',
                      }}
                    >
                      {inspectedOutput.frozenSnapshotUrl ? (
                        <img
                          src={inspectedOutput.frozenSnapshotUrl}
                          alt="Imagen congelada en proyector"
                          style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                        />
                      ) : inspectedOutput.frozenIsBlack ? (
                        <div style={{ width: '100%', height: '100%', background: '#000' }} />
                      ) : (
                        <SceneRenderer
                          scene={inspectedOutput.frozenScene ?? null}
                          textCleared={Boolean(inspectedOutput.frozenTextCleared)}
                          idleBackgroundUrl={idleBackgroundUrl}
                          idleBackgroundMediaType={idleBackgroundMediaType}
                          isPublicOutput={false}
                          isPrivatePreview={false}
                          transitionMs={0}
                          session={null}
                        />
                      )}
                      <span
                        style={{
                          position: 'absolute',
                          top: 2,
                          left: 3,
                          padding: '1px 4px',
                          borderRadius: 4,
                          background: 'rgba(10, 22, 44, 0.88)',
                          color: '#FACC15',
                          fontSize: 9,
                          fontWeight: 700,
                          lineHeight: 1.2,
                        }}
                      >
                        Público ve
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="monitor-transport-row">
              <button
                className="btn btn-xs"
                disabled={!inspectedOutput || !inspectedSession}
                onClick={() =>
                  inspectedOutput &&
                  void window.jaProyecciones.controlOutputSession(inspectedOutput.id, {
                    action: inspectedSession?.playing ? 'pause' : 'play',
                  })
                }
                title="Reproducir/Pausar video en salida inspeccionada"
              >
                {inspectedSession?.playing ? '⏸' : '▶'}
              </button>
              <button
                className="btn btn-xs"
                disabled={!inspectedOutput || !inspectedSession}
                onClick={() =>
                  inspectedOutput &&
                  void window.jaProyecciones.controlOutputSession(inspectedOutput.id, { action: 'stop' })
                }
                title="Detener video en salida"
              >
                ⏹
              </button>
              <span className="mono monitor-time">
                {formatDurationSeconds(inspectedSession?.currentTime ?? 0)} /{' '}
                {formatDurationSeconds(inspectedSession?.duration ?? 0)}
              </span>
              <input
                type="range"
                className="range-slider"
                style={{ flex: 1, minWidth: 40 }}
                min={0}
                max={Math.max(1, inspectedSession?.duration || 1)}
                step={0.5}
                disabled={!inspectedOutput || !inspectedSession || (inspectedSession.duration || 0) <= 0}
                value={Math.min(
                  inspectedSession?.currentTime ?? 0,
                  Math.max(1, inspectedSession?.duration || 1)
                )}
                onChange={(e) =>
                  inspectedOutput &&
                  void window.jaProyecciones.controlOutputSession(inspectedOutput.id, {
                    action: 'seek',
                    value: Number(e.target.value),
                  })
                }
                aria-label="Avance de Programa en vivo"
              />
              <button
                className={`btn btn-xs ${inspectedOutput?.loop ? 'btn-active-toggle' : ''}`}
                disabled={!inspectedOutput || inspectedOutput.role === 'operator'}
                onClick={() =>
                  inspectedOutput &&
                  void window.jaProyecciones.setOutputAction(inspectedOutput.id, {
                    type: 'set-loop',
                    loop: !inspectedOutput.loop,
                  })
                }
                title="Bucle en salida inspeccionada"
              >
                🔁 {inspectedOutput?.loop ? 'ON' : 'OFF'}
              </button>
              <button
                className={`btn btn-xs ${inspectedOutput?.muted ? 'btn-danger' : ''}`}
                disabled={!inspectedOutput || inspectedOutput.role === 'operator'}
                onClick={() =>
                  inspectedOutput &&
                  void window.jaProyecciones.setOutputAction(inspectedOutput.id, {
                    type: 'set-mute',
                    muted: !inspectedOutput.muted,
                  })
                }
                title={inspectedOutput?.muted ? 'Activar audio de esta salida' : 'Silenciar esta salida'}
              >
                {inspectedOutput?.muted ? '🔇' : '🔊'}
              </button>
            </div>
          </div>

          {/* 4) MULTIPANTALLA — DOCKED ON WIDE SCREENS */}
          {multipantallaPinned && (
            <div className="multipantalla-panel">{renderMultipantallaContent(false)}</div>
          )}
        </section>

        {/* QUICK-SEND STRIP + STAGE PRESETS */}
        <div className="quick-send-strip" aria-label="Envío rápido a pantallas">
          <div className="quick-send-left">
            <span className="quick-send-label">Pantallas destino:</span>
            {quickOutputs.length === 0 ? (
              <span className="badge">Sin monitores externos</span>
            ) : (
              quickOutputs.map((out) => {
                const isTarget = liveState.selectedTargetOutputIds.includes(out.id);
                return (
                  <button
                    key={out.id}
                    className={`btn btn-xs ${isTarget ? 'btn-ja-blue' : ''}`}
                    onClick={() => toggleTargetOutput(out.id)}
                    title={`Activar o desactivar «${out.label}» como destino de proyección`}
                  >
                    <span
                      style={{
                        color: out.visible ? '#4ADE80' : isTarget ? '#FFD100' : 'var(--text-muted)',
                      }}
                    >
                      ●
                    </span>
                    <span>{out.isLocalProgram ? 'Programa local' : out.label}</span>
                  </button>
                );
              })
            )}
            <button
              className="btn btn-xs btn-ghost"
              onClick={onToggleMultipantallaPinned}
              title={multipantallaPinned ? 'Ocultar columna lateral de Multipantalla para ampliar monitores' : 'Fijar columna de Multipantalla a la derecha'}
            >
              {multipantallaPinned ? '⇥ Ocultar panel' : '⇤ Fijar panel'}
            </button>
          </div>

          <div className="quick-send-right">
            <div className="segmented" style={{ padding: 1 }} title="Tamaño de monitores (o arrastra la barra inferior)">
              <button
                className={`segmented-btn ${stageHeight <= 245 ? 'active' : ''}`}
                style={{ padding: '2px 7px', fontSize: 10.5 }}
                onClick={() => onApplyPreset('compact')}
              >
                Compacto
              </button>
              <button
                className={`segmented-btn ${stageHeight > 245 && stageHeight <= 330 ? 'active' : ''}`}
                style={{ padding: '2px 7px', fontSize: 10.5 }}
                onClick={() => onApplyPreset('normal')}
              >
                Medio
              </button>
              <button
                className={`segmented-btn ${stageHeight > 330 ? 'active' : ''}`}
                style={{ padding: '2px 7px', fontSize: 10.5 }}
                onClick={() => onApplyPreset('large')}
              >
                Grande
              </button>
            </div>
            <button
              className="btn btn-xs"
              disabled={!inspectedOutput || inspectedOutput.role === 'operator'}
              onClick={() => void handleResetOverlays()}
              title="Quitar Negro, Congelar, Limpiar texto y Logo de la salida actual"
            >
              ↺ Restablecer
            </button>
          </div>
        </div>

        {/* DRAGGABLE HORIZONTAL RESIZE HANDLE */}
        <div
          className={`stage-resize-handle ${isDraggingSplitter ? 'is-dragging' : ''}`}
          onMouseDown={startStageResize}
          title="Arrastra arriba o abajo para ajustar el tamaño de Vista Previa y En Vivo"
          role="separator"
          aria-orientation="horizontal"
        >
          <span className="stage-resize-grip" />
        </div>
      </div>

      {/* COLLAPSIBLE MULTIPANTALLA SLIDE DRAWER (for compact screens or unpinned mode) */}
      {multipantallaDrawerOpen && (
        <div className="drawer-backdrop" onClick={onCloseMultipantallaDrawer}>
          <aside className="slide-drawer" style={{ width: 'min(92vw, 390px)' }} onClick={(e) => e.stopPropagation()}>
            {renderMultipantallaContent(true)}
            <div style={{ marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
              <button
                className="btn btn-sm"
                style={{ width: '100%' }}
                onClick={() => {
                  onToggleMultipantallaPinned();
                  onCloseMultipantallaDrawer();
                }}
              >
                {multipantallaPinned ? 'Desacoplar columna derecha' : 'Fijar Multipantalla a la derecha'}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* CORE-03: Internal Expanded Monitor Modal (Esc to close, NEVER captures physical screen) */}
      {expandedMonitor && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9998,
            background: 'rgba(4, 13, 27, 0.94)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            gap: 12,
          }}
          onClick={() => setExpandedMonitor(null)}
        >
          <div
            className="between"
            style={{ width: 'min(94vw, 1280px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <strong style={{ fontSize: 15 }}>
              {expandedMonitor === 'preview'
                ? `Vista Previa ampliada — ${liveState.previewScene?.label ?? 'Sin escena'}`
                : `${inspectedOutput?.label ?? 'Programa'} — ${inspectedOutput?.scene?.label ?? 'Sin señal'}`}
            </strong>
            <button className="btn btn-sm btn-primary" onClick={() => setExpandedMonitor(null)}>
              Cerrar ampliación (Esc)
            </button>
          </div>
          <div
            style={{
              width: 'min(94vw, 1280px)',
              aspectRatio: '16 / 9',
              background: '#000',
              borderRadius: 10,
              overflow: 'hidden',
              border: expandedMonitor === 'preview' ? '2px solid var(--accent-gold)' : '2px solid var(--accent-live)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {expandedMonitor === 'preview' ? (
              <SceneRenderer
                scene={liveState.previewScene}
                isPrivatePreview={true}
                isPublicOutput={false}
                previewLocalMuted={true}
              />
            ) : (
              <SceneRenderer
                scene={inspectedOutput?.scene ?? null}
                isBlack={inspectedOutput?.isBlack}
                textCleared={inspectedOutput?.textCleared}
                showLogoOverlay={inspectedOutput?.showLogoOverlay}
                logoUrl={logoUrl}
                logoMediaType={logoMediaType}
                idleBackgroundUrl={idleBackgroundUrl}
                idleBackgroundMediaType={idleBackgroundMediaType}
                isPublicOutput={false}
                programOutputVisible={Boolean(inspectedOutput?.visible)}
                isPrivatePreview={false}
                session={inspectedSession}
              />
            )}
          </div>
        </div>
      )}
    </>
  );
};
