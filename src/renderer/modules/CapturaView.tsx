// =============================================================================
// JA PROYECCIONES LAB — Módulo Captura de Ventanas (CAP-01, CAP-02)
// Enumera ventanas/pantallas reales del SO, bloquea captura recursiva propia,
// previa privada silenciada por defecto y detención explícita sin tocar Solo audio
// =============================================================================

import React, { useEffect, useState } from 'react';
import type { CaptureSourceInfo, LiveState, ScenePayload } from '../../shared/types';

interface Props {
  liveState: LiveState;
  onPrepareScene: (scene: ScenePayload) => void;
  onPublishScene: (scene: ScenePayload) => void;
  onNotify: (msg: string) => void;
}

export const CapturaView: React.FC<Props> = ({
  liveState,
  onPrepareScene,
  onPublishScene,
  onNotify,
}) => {
  const [sources, setSources] = useState<CaptureSourceInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'window' | 'screen' | 'all'>('window');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const loadSources = async () => {
    setLoading(true);
    try {
      const list = await window.jaProyecciones.listCaptureSources();
      setSources(list);
    } catch (err) {
      onNotify(
        `No se pudieron enumerar ventanas: ${err instanceof Error ? err.message : 'permiso denegado'}`
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSources();
  }, []);

  const visibleSources = sources.filter((s) => filter === 'all' || s.kind === filter);
  const outputsWithCapture = liveState.outputs.filter((o) => o.scene?.type === 'capture');

  const buildCaptureScene = (src: CaptureSourceInfo): ScenePayload => ({
    id: `capture-${src.id}`,
    label: `Captura · ${src.name}`,
    type: 'capture',
    aspectFit: 'contain',
    capture: {
      sourceId: src.id,
      sourceName: src.name,
      kind: src.kind,
      thumbnailDataUrl: src.thumbnailDataUrl,
    },
  });

  const handleStopCaptureOutputs = async () => {
    for (const out of outputsWithCapture) {
      await window.jaProyecciones.setOutputAction(out.id, { type: 'clear-program' });
    }
    onNotify('Captura retirada de las salidas activas (Solo audio y otros destinos siguen intactos).');
  };

  return (
    <div className="module-shell">
      <div className="module-sticky-bar">
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 className="panel-title">Captura de Ventanas</h2>
          </div>
          <div className="row-wrap" style={{ gap: 6 }}>
            <div className="segmented">
              <button
                className={`segmented-btn ${filter === 'window' ? 'active' : ''}`}
                onClick={() => setFilter('window')}
              >
                Ventanas
              </button>
              <button
                className={`segmented-btn ${filter === 'screen' ? 'active' : ''}`}
                onClick={() => setFilter('screen')}
              >
                Pantallas
              </button>
              <button
                className={`segmented-btn ${filter === 'all' ? 'active' : ''}`}
                onClick={() => setFilter('all')}
              >
                Todas
              </button>
            </div>
            <button className="btn btn-xs btn-primary" disabled={loading} onClick={() => void loadSources()}>
              {loading ? 'Actualizando...' : '↻ Actualizar'}
            </button>
            {outputsWithCapture.length > 0 && (
              <button className="btn btn-xs btn-danger" onClick={() => void handleStopCaptureOutputs()}>
                ⏹ Detener ({outputsWithCapture.length})
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="module-scroll-area">

      {visibleSources.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', padding: 24 }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>Sin ventanas disponibles</div>
          <p className="muted" style={{ margin: 0, fontSize: 12 }}>
            Abre la ventana que deseas proyectar (sin minimizarla) y pulsa «Actualizar fuentes».
          </p>
        </div>
      ) : (
        <div className="media-grid">
          {visibleSources.map((src) => {
            const isSelected = selectedId === src.id;
            const scene = buildCaptureScene(src);
            return (
              <div
                key={src.id}
                className={`media-card ${isSelected ? 'selected' : ''}`}
                style={src.isSelfWindow ? { opacity: 0.65 } : undefined}
              >
                <div
                  className="media-thumb"
                  onClick={() => {
                    if (src.isSelfWindow) {
                      onNotify('Captura bloqueada: no se permite capturar la propia consola/salida de JA Proyecciones (prevención de espejo infinito).');
                      return;
                    }
                    setSelectedId(src.id);
                    onPrepareScene(scene);
                  }}
                >
                  <img src={src.thumbnailDataUrl} alt={src.name} style={{ objectFit: 'contain' }} />
                  <span className="media-thumb-badge">
                    {src.isSelfWindow ? 'BLOQUEADA' : src.kind === 'screen' ? 'PANTALLA' : 'VENTANA'}
                  </span>
                </div>
                <div className="media-card-body">
                  <div className="media-card-title" title={src.name}>
                    {src.name}
                  </div>
                  <div className="media-card-actions">
                    <button
                      className="btn btn-xs"
                      disabled={src.isSelfWindow}
                      onClick={() => {
                        setSelectedId(src.id);
                        onPrepareScene(scene);
                      }}
                    >
                      Previa en vivo
                    </button>
                    <button
                      className="btn btn-xs btn-primary"
                      disabled={src.isSelfWindow}
                      onClick={() => {
                        setSelectedId(src.id);
                        onPublishScene(scene);
                      }}
                    >
                      ▶ Proyectar
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
};
