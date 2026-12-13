// =============================================================================
// JA PROYECCIONES LAB — Módulo Honores a Banderas (HON-01, HON-02, HON-03)
// Orden UMSE 2026 pp. 31–37, estado operativo Marcar realizado / Omitir con razón,
// y Solo audio explícito para marchas sin cortar visuales
// =============================================================================

import React, { useMemo, useState } from 'react';
import type {
  Asset,
  CeremonyTypeId,
  ClubId,
  ConfirmedVariants,
  ScenePayload,
  VenueType,
} from '../../shared/types';
import { CLUB_LABELS } from '../../data/catalog';
import { buildHonorsSubcues } from '../../shared/ceremonyEngine';
import { buildAssetMediaUrl, buildSceneFromCue } from '../sceneBuilder';

interface Props {
  assets: Asset[];
  assetsById: Map<string, Asset>;
  onRefreshAssets: () => Promise<void>;
  onPrepareScene: (scene: ScenePayload) => void;
  onPublishScene: (scene: ScenePayload) => void;
  onPlaySoloAudio: (opts: { assetId: string; mediaUrl: string; title: string }) => void;
  onOpenManualPage: (page: number) => void;
  onNotify: (msg: string) => void;
}

const ALL_CLUBS: ClubId[] = ['lj', 'gm', 'conquistadores', 'aventureros'];

export const HonoresView: React.FC<Props> = ({
  assets,
  assetsById,
  onRefreshAssets,
  onPrepareScene,
  onPublishScene,
  onPlaySoloAudio,
  onOpenManualPage,
  onNotify,
}) => {
  const [venue, setVenue] = useState<VenueType>('inside');
  const [ceremonyType, setCeremonyType] = useState<CeremonyTypeId>('honores');
  const [enabledClubs, setEnabledClubs] = useState<ClubId[]>([
    'lj',
    'gm',
    'conquistadores',
    'aventureros',
  ]);
  const [variants, setVariants] = useState<ConfirmedVariants>({
    ljLegionPlacement: 'after-ja-ideals',
    coordinateGmLjLegion: 'separate-both',
  });
  // HON-03: Operational status per step (never implies public emission!)
  const [stepStatus, setStepStatus] = useState<Record<string, { status: 'pending' | 'done' | 'skipped'; reason?: string }>>({});
  const [skipModalCue, setSkipModalCue] = useState<{ id: string; title: string } | null>(null);
  const [skipReasonDraft, setSkipReasonDraft] = useState('Ajuste local');

  const availableAssetIds = useMemo(
    () => new Set(assets.filter((a) => a.status === 'available').map((a) => a.id)),
    [assets]
  );

  const cues = useMemo(
    () =>
      buildHonorsSubcues({
        venue,
        ceremonyType,
        enabledClubs,
        variants,
        availableAssetIds,
      }),
    [venue, ceremonyType, enabledClubs, variants, availableAssetIds]
  );

  const toggleClub = (club: ClubId) => {
    setEnabledClubs((prev) =>
      prev.includes(club) ? prev.filter((c) => c !== club) : [...prev, club]
    );
  };

  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="panel col" style={{ gap: 10 }}>
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 className="panel-title">Consola de Honores a Banderas (UMSE 2026 · pp. 31–37)</h2>
            <p className="panel-subtitle">
              Orden oficial: México → Biblia → Banderas MJ (JA → Guías Mayores → Conquistadores → Aventureros) → Oración. Notas de saludo permanecen privadas.
            </p>
          </div>
          <button className="btn btn-sm" onClick={() => onOpenManualPage(31)}>
            Ver ubicación de banderas (pp. 31–33)
          </button>
        </div>

        <div className="row-wrap" style={{ gap: 16 }}>
          <div className="col" style={{ gap: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
              LUGAR DEL PROGRAMA (p. 34)
            </span>
            <div className="segmented">
              <button
                className={`segmented-btn ${venue === 'inside' ? 'active' : ''}`}
                onClick={() => setVenue('inside')}
              >
                Dentro de iglesia
              </button>
              <button
                className={`segmented-btn ${venue === 'outside' ? 'active' : ''}`}
                onClick={() => setVenue('outside')}
              >
                Fuera de iglesia
              </button>
            </div>
          </div>

          <div className="col" style={{ gap: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
              CONTEXTO CEREMONIAL (pp. 27, 36)
            </span>
            <div className="segmented">
              <button
                className={`segmented-btn ${ceremonyType !== 'investidura' ? 'active' : ''}`}
                onClick={() => setCeremonyType('honores')}
              >
                Ceremonia regular
              </button>
              <button
                className={`segmented-btn ${ceremonyType === 'investidura' ? 'active' : ''}`}
                onClick={() => setCeremonyType('investidura')}
              >
                Investidura (Legión GM)
              </button>
            </div>
          </div>

          <div className="col" style={{ gap: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
              CLUBES PARTICIPANTES
            </span>
            <div className="row-wrap" style={{ gap: 8 }}>
              {ALL_CLUBS.map((club) => (
                <label key={club} className="row" style={{ gap: 4, fontSize: 12, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={enabledClubs.includes(club)}
                    onChange={() => toggleClub(club)}
                  />
                  {CLUB_LABELS[club]}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="row-wrap" style={{ gap: 10 }}>
          {enabledClubs.includes('lj') && (
            <div className="row" style={{ gap: 6, fontSize: 12 }}>
              <span className="muted">Ubicación Legión LJ (p. 35):</span>
              <select
                className="select"
                value={variants.ljLegionPlacement ?? 'after-ja-ideals'}
                onChange={(e) =>
                  setVariants({
                    ...variants,
                    ljLegionPlacement: e.target.value as ConfirmedVariants['ljLegionPlacement'],
                  })
                }
              >
                <option value="after-ja-ideals">Al final del bloque JA</option>
                <option value="after-biblia">Después del Voto a la Biblia</option>
                <option value="before-ja-ideals">Antes de ideales JA</option>
              </select>
            </div>
          )}

          {ceremonyType === 'investidura' && (
            <div className="row" style={{ gap: 6, fontSize: 12 }}>
              <span style={{ color: '#FCD34D' }}>Marcha México Investidura (p. 27 vs p. 34):</span>
              <select
                className="select"
                value={variants.mexicoEntranceMarch ?? ''}
                onChange={(e) =>
                  setVariants({
                    ...variants,
                    mexicoEntranceMarch: (e.target.value || undefined) as ConfirmedVariants['mexicoEntranceMarch'],
                  })
                }
              >
                <option value="">— Pendiente de confirmar —</option>
                <option value="toque-bandera">Toque de Bandera (p. 27)</option>
                <option value="dios-guarde-instrumental">Dios Guarde a México instrumental (p. 34)</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Generated Honors Table */}
      <div className="panel table-scroll-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 34 }}>#</th>
              <th>Paso de Honores</th>
              <th style={{ width: 210 }}>Recurso vinculado</th>
              <th>Instrucciones privadas (operador)</th>
              <th style={{ width: 225 }}>Acciones y estado</th>
            </tr>
          </thead>
          <tbody>
            {cues.map((cue, idx) => {
              const asset = cue.assetId ? assetsById.get(cue.assetId) : undefined;
              const isAvailable = asset ? asset.status === 'available' : Boolean(cue.manualText);
              const op = stepStatus[cue.id] ?? { status: 'pending' };
              const scene = buildSceneFromCue(cue, {
                assetsById,
                slidesById: new Map(),
                candidatesById: new Map(),
                songsById: new Map(),
                hymnalItemsById: new Map(),
              });
              return (
                <tr
                  key={cue.id}
                  style={
                    op.status === 'done'
                      ? { opacity: 0.72, background: 'rgba(64,201,138,0.08)' }
                      : op.status === 'skipped'
                      ? { opacity: 0.55 }
                      : undefined
                  }
                >
                  <td>{idx + 1}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>
                      {cue.title}{' '}
                      {op.status === 'done' && <span className="badge badge-live">Realizado</span>}
                      {op.status === 'skipped' && (
                        <span className="badge badge-warn">Omitido{op.reason ? `: ${op.reason}` : ''}</span>
                      )}
                    </div>
                    {cue.sourcePages && cue.sourcePages.length > 0 && (
                      <button
                        className="btn btn-xs btn-ghost"
                        style={{ padding: 0, fontSize: 11, color: 'var(--accent-info)' }}
                        onClick={() => onOpenManualPage(cue.sourcePages![0])}
                      >
                        Manual p. {cue.sourcePages.join(', ')}
                      </button>
                    )}
                  </td>
                  <td>
                    {asset ? (
                      <div className="col" style={{ gap: 4 }}>
                        <span className={`badge ${isAvailable ? 'badge-live' : 'badge-warn'}`}>
                          {isAvailable ? asset.displayName : `Pendiente: ${asset.displayName}`}
                        </span>
                        {!isAvailable && (
                          <button
                            className="btn btn-xs"
                            onClick={async () => {
                              const updated = await window.jaProyecciones.relinkAsset(asset.id);
                              if (updated) {
                                await onRefreshAssets();
                                onNotify(`Vinculado: ${updated.displayName}`);
                              }
                            }}
                          >
                            Vincular archivo
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="badge badge-info">Texto oficial del Manual</span>
                    )}
                  </td>
                  <td style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{cue.notes}</td>
                  <td>
                    <div className="row-wrap" style={{ gap: 4 }}>
                      {asset && isAvailable && (asset.mediaType === 'audio' || cue.type === 'audio') ? (
                        <button
                          className="btn btn-xs btn-primary"
                          onClick={() =>
                            onPlaySoloAudio({
                              assetId: asset.id,
                              mediaUrl: buildAssetMediaUrl(asset.id),
                              title: asset.displayName,
                            })
                          }
                          title="Iniciar marcha en canal Solo audio sin borrar visuales"
                        >
                          ♫ Solo audio
                        </button>
                      ) : (
                        <>
                          <button
                            className="btn btn-xs"
                            disabled={!isAvailable}
                            onClick={() => onPrepareScene(scene)}
                          >
                            Previa
                          </button>
                          <button
                            className="btn btn-xs btn-primary"
                            disabled={!isAvailable}
                            onClick={() => onPublishScene(scene)}
                          >
                            ▶ Proyectar
                          </button>
                        </>
                      )}
                      <button
                        className={`btn btn-xs ${op.status === 'done' ? 'btn-live' : ''}`}
                        onClick={() =>
                          setStepStatus((prev) => ({
                            ...prev,
                            [cue.id]: { status: op.status === 'done' ? 'pending' : 'done' },
                          }))
                        }
                        title="Estado operativo (no afecta Programa)"
                      >
                        ✓
                      </button>
                      <button
                        className="btn btn-xs"
                        onClick={() => {
                          if (op.status === 'skipped') {
                            setStepStatus((prev) => ({ ...prev, [cue.id]: { status: 'pending' } }));
                            return;
                          }
                          setSkipModalCue({ id: cue.id, title: cue.title });
                          setSkipReasonDraft('Ajuste local');
                        }}
                        title="Omitir paso con motivo registrado"
                      >
                        Omitir
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {skipModalCue && (
        <div
          onClick={() => setSkipModalCue(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(3, 10, 22, 0.72)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            className="panel col"
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 420, gap: 10, padding: 16 }}
          >
            <strong>Omitir paso: {skipModalCue.title}</strong>
            <label className="muted" style={{ fontSize: 12 }}>
              Motivo de omisión (opcional, solo registro operativo):
            </label>
            <input
              className="input"
              autoFocus
              value={skipReasonDraft}
              onChange={(e) => setSkipReasonDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setStepStatus((prev) => ({
                    ...prev,
                    [skipModalCue.id]: {
                      status: 'skipped',
                      reason: skipReasonDraft.trim() || undefined,
                    },
                  }));
                  setSkipModalCue(null);
                }
                if (e.key === 'Escape') setSkipModalCue(null);
              }}
              placeholder="Ej. Ajuste local"
            />
            <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
              <button className="btn btn-sm" onClick={() => setSkipModalCue(null)}>
                Cancelar
              </button>
              <button
                className="btn btn-sm btn-primary"
                onClick={() => {
                  setStepStatus((prev) => ({
                    ...prev,
                    [skipModalCue.id]: {
                      status: 'skipped',
                      reason: skipReasonDraft.trim() || undefined,
                    },
                  }));
                  setSkipModalCue(null);
                }}
              >
                Registrar omisión
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
