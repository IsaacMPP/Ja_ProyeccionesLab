// =============================================================================
// JA PROYECCIONES LAB — Módulo Aspirantes (ASP-01, ASP-02, ASP-03)
// Consentimiento de foto, Marcar presentado (operativo), Seguir en Programa
// explícito manteniendo música Solo audio continua (A-ASP-04 / X07)
// =============================================================================

import React, { useMemo, useState } from 'react';
import type {
  Asset,
  Candidate,
  CandidateCategory,
  ClubId,
  LiveState,
  Program,
  ScenePayload,
} from '../../shared/types';
import { CLUB_CLASSES, CLUB_LABELS } from '../../data/catalog';
import { orderCandidatesForCeremony, previewCandidatesCsv } from '../../shared/ceremonyEngine';
import { buildSceneFromCandidate, buildSceneFromCertification } from '../sceneBuilder';

interface Props {
  liveState: LiveState;
  activeProgram: Program | null;
  candidates: Candidate[];
  assetsById: Map<string, Asset>;
  onRefreshCandidates: () => Promise<void>;
  onPrepareScene: (scene: ScenePayload) => void;
  onPublishScene: (scene: ScenePayload) => void;
  onNotify: (msg: string) => void;
}

export const AspirantesView: React.FC<Props> = ({
  liveState,
  activeProgram,
  candidates,
  assetsById,
  onRefreshCandidates,
  onPrepareScene,
  onPublishScene,
  onNotify,
}) => {
  const eventId = activeProgram?.id ?? 'default-event';
  const [fullName, setFullName] = useState('');
  const [ministry, setMinistry] = useState<ClubId>('conquistadores');
  const [classId, setClassId] = useState('co.amigo');
  const [category, setCategory] = useState<CandidateCategory>('clase');
  const [clubName, setClubName] = useState('');
  const [advanced, setAdvanced] = useState(false);
  const [photoConsent, setPhotoConsent] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [followPresent, setFollowPresent] = useState(false);
  const [hasProjectedCand, setHasProjectedCand] = useState(false);

  const eventCandidates = useMemo(() => {
    const ordered = orderCandidatesForCeremony(candidates.filter((c) => c.eventId === eventId));
    const q = search.trim().toLowerCase();
    if (!q) return ordered;
    return ordered.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        (c.clubName ?? '').toLowerCase().includes(q)
    );
  }, [candidates, eventId, search]);

  const classesForClub = useMemo(
    () => CLUB_CLASSES.filter((c) => c.club === ministry),
    [ministry]
  );

  const handleAddCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const cand: Candidate = {
      id: `cand-${Date.now()}`,
      eventId,
      fullName: fullName.trim(),
      ministry,
      classId,
      advanced,
      clubName: clubName.trim() || undefined,
      church: activeProgram?.church,
      displayOrder: eventCandidates.length + 1,
      category,
      readyStatus: 'ready',
      photoPermissionConfirmed: photoConsent,
      updatedAt: new Date().toISOString(),
    };
    await window.jaProyecciones.saveCandidate(cand);
    await onRefreshCandidates();
    setFullName('');
    onNotify(`Aspirante «${cand.fullName}» agregado.`);
  };

  const handleStepCandidate = (dir: 'prev' | 'next') => {
    if (eventCandidates.length === 0) return;
    const nextIdx =
      dir === 'next'
        ? Math.min(eventCandidates.length - 1, selectedIdx + 1)
        : Math.max(0, selectedIdx - 1);
    setSelectedIdx(nextIdx);
    const cand = eventCandidates[nextIdx];
    const scene = buildSceneFromCandidate(cand, assetsById, activeProgram);
    if (followPresent && !liveState.outputsLocked) {
      onPublishScene(scene);
    } else {
      onPrepareScene(scene);
    }
  };

  const handleTogglePresented = async (cand: Candidate) => {
    const nextStatus = cand.readyStatus === 'presented' ? 'ready' : 'presented';
    await window.jaProyecciones.saveCandidate({
      ...cand,
      readyStatus: nextStatus,
      updatedAt: new Date().toISOString(),
    });
    await onRefreshCandidates();
  };

  const handleImportCsv = async () => {
    const csvText = await window.jaProyecciones.pickCsvFileText();
    if (!csvText) return;
    const preview = previewCandidatesCsv(csvText, eventCandidates);
    const now = new Date().toISOString();
    const valid: Candidate[] = preview.rows
      .filter((r) => r.errors.length === 0 && !r.isDuplicate && r.parsed)
      .map((r, i) => ({
        ...r.parsed!,
        id: `cand-csv-${Date.now()}-${i}`,
        eventId,
        updatedAt: now,
      }));
    if (valid.length === 0) {
      onNotify('El CSV no contiene filas válidas nuevas de aspirantes.');
      return;
    }
    await window.jaProyecciones.bulkSaveCandidates(valid);
    await onRefreshCandidates();
    onNotify(
      `Importados ${valid.length} aspirante(s) desde CSV${preview.errorCount > 0 ? ` (${preview.errorCount} filas con error)` : ''}.`
    );
  };

  const handleMatchPhotos = async () => {
    if (eventCandidates.length === 0) return;
    const matches = await window.jaProyecciones.pickPhotoFolderMatches(
      eventCandidates.map((c) => c.id)
    );
    if (matches.length === 0) {
      onNotify('No se encontraron coincidencias de foto por nombre en la carpeta seleccionada.');
      return;
    }
    for (const m of matches) {
      await window.jaProyecciones.assignPhotoToCandidate(m.candidateId, m.matchedFilePath, true);
    }
    await onRefreshCandidates();
    onNotify(`Se vincularon ${matches.length} foto(s) a aspirantes.`);
  };

  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="panel col" style={{ gap: 8 }}>
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 className="panel-title">Aspirantes (Investidura, Pañoletas y Reconocimientos)</h2>
            <p className="panel-subtitle">
              Evento: <strong>{activeProgram?.title ?? 'Listado general'}</strong> ·{' '}
              {eventCandidates.length} aspirante(s). La música Solo audio continúa sin reiniciarse al pasar personas.
            </p>
          </div>
          <div className="row-wrap" style={{ gap: 6 }}>
            <button className="btn btn-sm" onClick={() => void handleImportCsv()}>
              Importar CSV
            </button>
            <button
              className="btn btn-sm"
              disabled={eventCandidates.length === 0}
              onClick={() => void handleMatchPhotos()}
            >
              Vincular fotos
            </button>
            {activeProgram && (
              <button
                className="btn btn-sm btn-primary"
                onClick={() =>
                  onPublishScene(buildSceneFromCertification(activeProgram, eventCandidates))
                }
              >
                ▶ Certificación ({eventCandidates.length})
              </button>
            )}
          </div>
        </div>

        {/* Live presentation transport + Search */}
        <div className="between" style={{ flexWrap: 'wrap', gap: 6 }}>
          <input
            className="input"
            style={{ width: 230 }}
            placeholder="Buscar aspirante sin emitir..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="row-wrap" style={{ gap: 6 }}>
            <button
              className={`btn btn-xs ${followPresent ? 'btn-live' : ''}`}
              disabled={!hasProjectedCand || liveState.outputsLocked}
              onClick={() => setFollowPresent((v) => !v)}
              title="Proyecta un aspirante primero para armar «Seguir en Programa» (ASP-03)"
            >
              {followPresent ? '● Seguir en Programa: ON' : 'Seguir en Programa: OFF'}
            </button>
            <button
              className="btn btn-xs"
              disabled={eventCandidates.length === 0}
              onClick={() => handleStepCandidate('prev')}
            >
              ← Anterior
            </button>
            <button
              className="btn btn-xs btn-primary"
              disabled={eventCandidates.length === 0}
              onClick={() => handleStepCandidate('next')}
            >
              Siguiente →
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void handleAddCandidate(e)} className="row-wrap" style={{ gap: 6 }}>
          <input
            className="input"
            style={{ flex: 2, minWidth: 180 }}
            placeholder="Nombre completo del aspirante"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <select
            className="select"
            value={ministry}
            onChange={(e) => {
              const next = e.target.value as ClubId;
              setMinistry(next);
              const firstCls = CLUB_CLASSES.find((c) => c.club === next);
              setClassId(firstCls?.id ?? '');
            }}
          >
            {(['aventureros', 'conquistadores', 'gm', 'lj'] as ClubId[]).map((c) => (
              <option key={c} value={c}>
                {CLUB_LABELS[c]}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
          >
            {classesForClub.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={category}
            onChange={(e) => setCategory(e.target.value as CandidateCategory)}
          >
            <option value="clase">Clase regular</option>
            <option value="panoleta">Pañoleta</option>
            <option value="clases-agrupadas">Clases Agrupadas</option>
            <option value="barra-buena-conducta">Barra Buena Conducta</option>
            <option value="estrella-servicio">Estrella de Servicio</option>
          </select>
          <input
            className="input"
            style={{ width: 120 }}
            placeholder="Club"
            value={clubName}
            onChange={(e) => setClubName(e.target.value)}
          />
          <label className="row" style={{ fontSize: 11.5 }}>
            <input
              type="checkbox"
              checked={advanced}
              onChange={(e) => setAdvanced(e.target.checked)}
            />
            Avanzada
          </label>
          <label className="row" style={{ fontSize: 11.5 }} title="Consentimiento local para proyección de foto (ASP-01)">
            <input
              type="checkbox"
              checked={photoConsent}
              onChange={(e) => setPhotoConsent(e.target.checked)}
            />
            Permiso foto
          </label>
          <button type="submit" className="btn btn-sm btn-primary">
            + Agregar
          </button>
        </form>
      </div>

      <div className="panel table-scroll-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 34 }}>#</th>
              <th>Nombre</th>
              <th>Club / Ministerio</th>
              <th>Clase / Categoría</th>
              <th style={{ width: 70 }}>Foto</th>
              <th style={{ width: 220 }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {eventCandidates.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: 20 }} className="muted">
                  Sin aspirantes registrados para este evento. Agrégalos arriba o importa un archivo CSV.
                </td>
              </tr>
            ) : (
              eventCandidates.map((cand, idx) => {
                const scene = buildSceneFromCandidate(cand, assetsById, activeProgram);
                const cls = CLUB_CLASSES.find((c) => c.id === cand.classId);
                const isPresented = cand.readyStatus === 'presented';
                return (
                  <tr
                    key={cand.id}
                    style={
                      idx === selectedIdx
                        ? { background: 'rgba(255,196,0,0.08)' }
                        : isPresented
                        ? { opacity: 0.72 }
                        : undefined
                    }
                  >
                    <td>{idx + 1}</td>
                    <td style={{ fontWeight: 600 }}>
                      {cand.fullName}{' '}
                      {isPresented && <span className="badge badge-live">Presentado</span>}
                    </td>
                    <td>
                      {CLUB_LABELS[cand.ministry]}
                      {cand.clubName ? ` · ${cand.clubName}` : ''}
                    </td>
                    <td>
                      {cls?.name ?? cand.classId ?? '—'}
                      {cand.advanced ? ' (Avanzada)' : ''} ·{' '}
                      <span className="badge">{cand.category}</span>
                    </td>
                    <td>
                      <span className={`badge ${cand.photoAssetId ? 'badge-live' : ''}`}>
                        {cand.photoAssetId ? 'Sí' : 'No'}
                      </span>
                    </td>
                    <td>
                      <div className="row" style={{ gap: 4 }}>
                        <button
                          className="btn btn-xs"
                          onClick={() => {
                            setSelectedIdx(idx);
                            onPrepareScene(scene);
                          }}
                        >
                          Previa
                        </button>
                        <button
                          className="btn btn-xs btn-primary"
                          onClick={() => {
                            setSelectedIdx(idx);
                            onPublishScene(scene);
                            setHasProjectedCand(true);
                          }}
                        >
                          ▶
                        </button>
                        <button
                          className={`btn btn-xs ${isPresented ? 'btn-live' : ''}`}
                          onClick={() => void handleTogglePresented(cand)}
                          title="Estado operativo: marcar presentado (no implica certificación oficial)"
                        >
                          ✓
                        </button>
                        <button
                          className="btn btn-xs btn-danger"
                          onClick={async () => {
                            if (!window.confirm(`¿Quitar registro de «${cand.fullName}»? (El archivo de foto original no se borra).`)) return;
                            await window.jaProyecciones.deleteCandidate(cand.id);
                            await onRefreshCandidates();
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
