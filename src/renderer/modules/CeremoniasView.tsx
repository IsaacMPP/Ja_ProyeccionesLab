// =============================================================================
// JA PROYECCIONES LAB — Módulo Ceremonias y Programas (CER-01..03, PRG-01..02)
// 5 ceremonias UMSE + Cultos ordinarios sin clubes + pasos manuales +
// cronómetro informativo manual (nunca autoavance) + marcar realizado
// =============================================================================

import React, { useEffect, useMemo, useState } from 'react';
import type {
  Asset,
  Candidate,
  CeremonyTypeId,
  ClubId,
  ConfirmedVariants,
  Program,
  VenueType,
} from '../../shared/types';
import { CEREMONY_TEMPLATES } from '../../data/templates';
import { CLUB_LABELS } from '../../data/catalog';
import {
  calculateProgramDuration,
  generateProgramFromTemplate,
  runPreflightCheck,
  syncCandidatesIntoProgram,
} from '../../shared/ceremonyEngine';
import { formatDurationSeconds } from '../../shared/utils';

interface Props {
  mode: 'ceremonias' | 'programas';
  programs: Program[];
  activeProgram: Program | null;
  assets: Asset[];
  candidates: Candidate[];
  onSelectProgram: (id: string) => void;
  onSaveProgram: (program: Program) => Promise<void>;
  onDeleteProgram: (id: string) => Promise<void>;
  onDuplicateProgram: (id: string) => Promise<void>;
  onOpenManualPage: (page: number) => void;
  onNotify: (msg: string) => void;
}

const ALL_CLUBS: ClubId[] = ['lj', 'gm', 'conquistadores', 'aventureros'];

const ORDINARY_WORSHIP_PRESETS = [
  {
    id: 'escuela-sabatica',
    label: 'Escuela Sabática (ordinario)',
    blocks: [
      { title: 'Música previa', mins: 10 },
      { title: 'Bienvenida y ejercicio de canto', mins: 10 },
      { title: 'Oración y lectura bíblica', mins: 5 },
      { title: 'Misionero mundial y repaso de la lección', mins: 45 },
    ],
  },
  {
    id: 'culto-divino',
    label: 'Culto Divino (ordinario)',
    blocks: [
      { title: 'Música previa y entrada de plataforma', mins: 5 },
      { title: 'Bienvenida e Himno de apertura', mins: 10 },
      { title: 'Oración intercesora y diezmos/ofrendas', mins: 10 },
      { title: 'Lectura bíblica y canto especial', mins: 8 },
      { title: 'Sermón', mins: 35 },
      { title: 'Himno final y bendición', mins: 5 },
    ],
  },
  {
    id: 'sociedad-jovenes',
    label: 'Sociedad de Jóvenes',
    blocks: [
      { title: 'Cantos juveniles de apertura', mins: 15 },
      { title: 'Bienvenida, ideales JA y oración', mins: 10 },
      { title: 'Tema central / dinámica', mins: 30 },
      { title: 'Canto final y despedida', mins: 5 },
    ],
  },
];

export const CeremoniasView: React.FC<Props> = ({
  mode,
  programs,
  activeProgram,
  assets,
  candidates,
  onSelectProgram,
  onSaveProgram,
  onDeleteProgram,
  onDuplicateProgram,
  onOpenManualPage,
  onNotify,
}) => {
  const [templateId, setTemplateId] = useState<CeremonyTypeId>('investidura');
  const [title, setTitle] = useState('');
  const [church, setChurch] = useState('');
  const [district, setDistrict] = useState('');
  const [venue, setVenue] = useState<VenueType>('inside');
  const [enabledClubs, setEnabledClubs] = useState<ClubId[]>([
    'lj',
    'gm',
    'conquistadores',
    'aventureros',
  ]);
  const [variants] = useState<ConfirmedVariants>({
    clasesAgrupadasLocation: 'end-of-investidura',
    ljLegionPlacement: 'after-ja-ideals',
  });

  // PRG-02: Manual step addition form
  const [manualBlockTitle, setManualBlockTitle] = useState('');
  const [manualBlockMins, setManualBlockMins] = useState('5');
  const [manualBlockNotes, setManualBlockNotes] = useState('');

  // CER-03 / PRG-02: Informative manual stopwatch persisted across tab switches (NEVER auto-advances!)
  const [stopwatchSec, setStopwatchSec] = useState<number>(() => {
    try {
      const raw = window.sessionStorage.getItem('ja_ceremony_stopwatch');
      if (!raw) return 0;
      const parsed = JSON.parse(raw) as { accumulatedSec: number; startedAt: number | null };
      if (parsed.startedAt) {
        return Math.max(0, parsed.accumulatedSec + Math.floor((Date.now() - parsed.startedAt) / 1000));
      }
      return Math.max(0, parsed.accumulatedSec || 0);
    } catch {
      return 0;
    }
  });
  const [stopwatchRunning, setStopwatchRunning] = useState<boolean>(() => {
    try {
      const raw = window.sessionStorage.getItem('ja_ceremony_stopwatch');
      if (!raw) return false;
      const parsed = JSON.parse(raw) as { startedAt: number | null };
      return Boolean(parsed.startedAt);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        'ja_ceremony_stopwatch',
        JSON.stringify({
          accumulatedSec: stopwatchSec,
          startedAt: stopwatchRunning ? Date.now() : null,
        })
      );
    } catch {
      // ignore sessionStorage restrictions
    }
  }, [stopwatchSec, stopwatchRunning]);

  useEffect(() => {
    if (!stopwatchRunning) return;
    const t = setInterval(() => setStopwatchSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [stopwatchRunning]);

  const templateList = useMemo(() => Object.values(CEREMONY_TEMPLATES), []);
  const selectedTemplate = CEREMONY_TEMPLATES[templateId] ?? templateList[0];

  const availableAssetIds = useMemo(
    () => new Set(assets.filter((a) => a.status === 'available').map((a) => a.id)),
    [assets]
  );

  const preflight = useMemo(
    () => (activeProgram ? runPreflightCheck(activeProgram, assets) : null),
    [activeProgram, assets]
  );

  const duration = useMemo(
    () => (activeProgram ? calculateProgramDuration(activeProgram) : null),
    [activeProgram]
  );

  const handleCreateProgram = async () => {
    const program = generateProgramFromTemplate({
      templateId,
      title: title.trim() || selectedTemplate.title,
      date: new Date().toISOString().slice(0, 10),
      church: church.trim() || 'Iglesia Local',
      district: district.trim(),
      venue,
      enabledClubs,
      confirmedVariants: variants,
      availableAssetIds,
    });
    await onSaveProgram(program);
    onSelectProgram(program.id);
    setTitle('');
    onNotify(`Programa «${program.title}» generado con base en ${selectedTemplate.sourceEdition}.`);
  };

  const handleCreateOrdinaryWorship = async (presetId: string) => {
    const preset = ORDINARY_WORSHIP_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const now = new Date().toISOString();
    const prog: Program = {
      id: `prog-culto-${Date.now()}`,
      title: title.trim() || `${preset.label} — ${now.slice(0, 10)}`,
      date: now.slice(0, 10),
      church: church.trim() || 'Iglesia Local',
      district: district.trim(),
      venue,
      enabledClubs: [],
      templateId: 'blank',
      templateVersion: 'culto-ordinario',
      printedTotalMinutes: null,
      confirmedVariants: {},
      blocks: preset.blocks.map((b, idx) => ({
        id: `blk-${Date.now()}-${idx}`,
        order: idx + 1,
        title: b.title,
        plannedMinutes: b.mins,
        notes: 'Acto de culto ordinario (avance manual).',
        enabled: true,
        subcues: [
          {
            id: `cue-${Date.now()}-${idx}`,
            order: 1,
            title: b.title,
            type: 'note',
            notes: 'Paso físico / nota privada del operador.',
            advancePolicy: 'manual',
            enabled: true,
            operationalStatus: 'pending',
          },
        ],
      })),
      createdAt: now,
      updatedAt: now,
    };
    await onSaveProgram(prog);
    onSelectProgram(prog.id);
    setTitle('');
    onNotify(`Programa ordinario «${prog.title}» creado (sin exigir clubes).`);
  };

  const handleAddManualBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProgram || !manualBlockTitle.trim()) return;
    const mins = manualBlockMins.trim() ? Number(manualBlockMins) : null;
    const nextOrder = activeProgram.blocks.length + 1;
    const updated: Program = {
      ...activeProgram,
      blocks: [
        ...activeProgram.blocks,
        {
          id: `blk-manual-${Date.now()}`,
          order: nextOrder,
          title: manualBlockTitle.trim(),
          plannedMinutes: Number.isFinite(mins) ? mins : null,
          notes: manualBlockNotes.trim(),
          enabled: true,
          modifiedFromTemplate: true,
          subcues: [
            {
              id: `cue-manual-${Date.now()}`,
              order: 1,
              title: manualBlockTitle.trim(),
              type: 'note',
              notes: manualBlockNotes.trim() || 'Paso manual del operador (no modifica Programa público por sí mismo).',
              advancePolicy: 'manual',
              enabled: true,
              operationalStatus: 'pending',
            },
          ],
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    await onSaveProgram(updated);
    setManualBlockTitle('');
    setManualBlockNotes('');
    onNotify(`Paso «${manualBlockTitle.trim()}» añadido al programa.`);
  };

  const toggleBlockDone = async (blockId: string) => {
    if (!activeProgram) return;
    const updated: Program = {
      ...activeProgram,
      blocks: activeProgram.blocks.map((b) => {
        if (b.id !== blockId) return b;
        const allDone = b.subcues.every((c) => c.operationalStatus === 'done');
        return {
          ...b,
          subcues: b.subcues.map((c) => ({
            ...c,
            operationalStatus: allDone ? 'pending' : 'done',
          })),
        };
      }),
      updatedAt: new Date().toISOString(),
    };
    await onSaveProgram(updated);
  };

  const handleSyncCandidates = async () => {
    if (!activeProgram) return;
    const eventCandidates = candidates.filter((c) => c.eventId === activeProgram.id);
    const updated = syncCandidatesIntoProgram(activeProgram, eventCandidates);
    await onSaveProgram(updated);
    onNotify(`Se sincronizaron ${eventCandidates.length} aspirante(s) en el programa activo.`);
  };

  const toggleBlock = async (blockId: string) => {
    if (!activeProgram) return;
    const updated: Program = {
      ...activeProgram,
      blocks: activeProgram.blocks.map((b) =>
        b.id === blockId ? { ...b, enabled: !b.enabled, modifiedFromTemplate: true } : b
      ),
      updatedAt: new Date().toISOString(),
    };
    await onSaveProgram(updated);
  };

  const updateActiveVariant = async (patch: Partial<ConfirmedVariants>) => {
    if (!activeProgram) return;
    const mergedVariants = { ...activeProgram.confirmedVariants, ...patch };
    const regenerated = generateProgramFromTemplate({
      templateId: activeProgram.templateId,
      title: activeProgram.title,
      date: activeProgram.date,
      church: activeProgram.church,
      district: activeProgram.district,
      association: activeProgram.association,
      theme: activeProgram.theme,
      venue: activeProgram.venue,
      enabledClubs: activeProgram.enabledClubs,
      confirmedVariants: mergedVariants,
      availableAssetIds,
    });
    await onSaveProgram({ ...regenerated, id: activeProgram.id, createdAt: activeProgram.createdAt });
    onNotify('Variante normativa confirmada y programa actualizado.');
  };

  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="panel col" style={{ gap: 10 }}>
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 className="panel-title">
              {mode === 'ceremonias'
                ? 'Ceremonias Oficiales (Manual UMSE 2026)'
                : 'Organizador de Programas de Culto y Eventos'}
            </h2>
            <p className="panel-subtitle">
              5 ceremonias UMSE 2026 + cultos ordinarios sin clubes. El cronómetro es solo informativo y jamás dispara avance automático.
            </p>
          </div>
          <div className="row-wrap" style={{ gap: 6 }}>
            {/* Informative manual stopwatch (CER-03 / PRG-02) */}
            <span className="badge badge-info mono" style={{ fontSize: 12 }}>
              ⏱ {formatDurationSeconds(stopwatchSec)}
            </span>
            <button
              className="btn btn-xs"
              onClick={() => setStopwatchRunning((r) => !r)}
              title="Cronómetro informativo manual (no dispara cambios en Programa)"
            >
              {stopwatchRunning ? 'Pausar' : 'Iniciar reloj'}
            </button>
            <button
              className="btn btn-xs"
              onClick={() => {
                setStopwatchRunning(false);
                setStopwatchSec(0);
              }}
            >
              00:00
            </button>
            <button
              className="btn btn-sm"
              onClick={async () => {
                const imported = await window.jaProyecciones.importProgramJson();
                if (imported) {
                  await onSaveProgram(imported);
                  onSelectProgram(imported.id);
                  onNotify(`Programa «${imported.title}» importado.`);
                }
              }}
            >
              Importar JSON
            </button>
            {activeProgram && (
              <button
                className="btn btn-sm"
                onClick={async () => {
                  const p = await window.jaProyecciones.exportProgramJson(activeProgram.id);
                  if (p) onNotify(`Programa exportado a ${p}`);
                }}
              >
                Exportar JSON
              </button>
            )}
          </div>
        </div>

        {/* Ordinary Worship Quick Presets (PRG-01) */}
        <div className="row-wrap" style={{ gap: 6 }}>
          <span className="muted" style={{ fontSize: 11.5, fontWeight: 700 }}>Culto ordinario rápido:</span>
          {ORDINARY_WORSHIP_PRESETS.map((pr) => (
            <button
              key={pr.id}
              className="btn btn-xs"
              onClick={() => void handleCreateOrdinaryWorship(pr.id)}
            >
              + {pr.label}
            </button>
          ))}
        </div>

        {/* Ceremonial Template Builder */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8 }}>
          <div className="col" style={{ gap: 4 }}>
            <label style={{ fontSize: 11, fontWeight: 700 }}>Plantilla ceremonial UMSE</label>
            <select
              className="select"
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value as CeremonyTypeId)}
            >
              {templateList.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="col" style={{ gap: 4 }}>
            <label style={{ fontSize: 11, fontWeight: 700 }}>Título del evento</label>
            <input
              className="input"
              placeholder={selectedTemplate.title}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="col" style={{ gap: 4 }}>
            <label style={{ fontSize: 11, fontWeight: 700 }}>Iglesia / Distrito</label>
            <div className="row" style={{ gap: 4 }}>
              <input
                className="input"
                style={{ flex: 1 }}
                placeholder="Iglesia"
                value={church}
                onChange={(e) => setChurch(e.target.value)}
              />
              <input
                className="input"
                style={{ width: 100 }}
                placeholder="Distrito"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              />
            </div>
          </div>

          <div className="col" style={{ gap: 4 }}>
            <label style={{ fontSize: 11, fontWeight: 700 }}>Lugar y acción</label>
            <div className="row" style={{ gap: 6 }}>
              <select
                className="select"
                value={venue}
                onChange={(e) => setVenue(e.target.value as VenueType)}
              >
                <option value="inside">Dentro de iglesia</option>
                <option value="outside">Fuera de iglesia</option>
              </select>
              <button className="btn btn-sm btn-primary" onClick={() => void handleCreateProgram()}>
                + Generar
              </button>
            </div>
          </div>
        </div>

        <div className="row-wrap" style={{ gap: 10 }}>
          {ALL_CLUBS.map((club) => (
            <label key={club} className="row" style={{ gap: 4, fontSize: 12, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={enabledClubs.includes(club)}
                onChange={() =>
                  setEnabledClubs((prev) =>
                    prev.includes(club) ? prev.filter((c) => c !== club) : [...prev, club]
                  )
                }
              />
              {CLUB_LABELS[club]}
            </label>
          ))}
          {selectedTemplate.sourcePages.length > 0 && (
            <button
              className="btn btn-xs btn-ghost"
              onClick={() => onOpenManualPage(selectedTemplate.sourcePages[0])}
            >
              Ver en Manual (pp. {selectedTemplate.sourcePages.join(', ')})
            </button>
          )}
        </div>
      </div>

      {/* Saved Programs + Editor */}
      <div className="split-pane">
        <div className="panel col">
          <strong>Programas guardados ({programs.length})</strong>
          {programs.length === 0 ? (
            <div className="muted" style={{ fontSize: 12 }}>
              Crea un culto ordinario o genera una ceremonia UMSE arriba.
            </div>
          ) : (
            programs.map((p) => (
              <div
                key={p.id}
                className={`queue-cue-row ${activeProgram?.id === p.id ? 'is-selected' : ''}`}
                onClick={() => onSelectProgram(p.id)}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.title}
                  </div>
                  <div className="muted" style={{ fontSize: 10.5 }}>
                    {p.date} · {p.church || 'Sin iglesia'}
                  </div>
                </div>
                <div className="row" style={{ gap: 3 }} onClick={(e) => e.stopPropagation()}>
                  <button
                    className="btn btn-xs"
                    onClick={() => void onDuplicateProgram(p.id)}
                    title="Duplicar programa"
                  >
                    ⧉
                  </button>
                  <button
                    className="btn btn-xs btn-danger"
                    onClick={() => {
                      if (window.confirm(`¿Eliminar el programa «${p.title}»?`)) {
                        void onDeleteProgram(p.id);
                      }
                    }}
                    title="Eliminar programa"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="panel col">
          {!activeProgram ? (
            <div className="muted" style={{ textAlign: 'center', padding: 20 }}>
              Selecciona un programa a la izquierda para revisar su Preflight y bloques.
            </div>
          ) : (
            <>
              <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <h3 style={{ margin: 0 }}>{activeProgram.title}</h3>
                  <div className="muted" style={{ fontSize: 11.5 }}>
                    Plantilla: {activeProgram.templateId} ({activeProgram.templateVersion}) ·{' '}
                    {activeProgram.venue === 'inside' ? 'Dentro de iglesia' : 'Fuera de iglesia'}
                  </div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <button className="btn btn-xs btn-primary" onClick={() => void handleSyncCandidates()}>
                    Sincronizar aspirantes
                  </button>
                  {duration && (
                    <span className="badge badge-info">
                      Suma real: {duration.computedMinutes ?? '—'} min
                      {duration.printedMinutes !== null ? ` (Manual: ${duration.printedMinutes} min)` : ''}
                    </span>
                  )}
                </div>
              </div>

              {duration?.hasDiscrepancy && (
                <div className="notice-banner notice-warn">{duration.discrepancyNote}</div>
              )}

              {preflight && preflight.unconfirmedDiscrepancies.length > 0 && (
                <div className="notice-banner notice-warn col" style={{ gap: 6 }}>
                  <strong>Discrepancias normativas por confirmar ({preflight.unconfirmedDiscrepancies.length}):</strong>
                  {activeProgram.templateId === 'investidura' && (
                    <div className="row-wrap" style={{ gap: 8 }}>
                      <span>Marcha Bandera de México (p. 27 vs p. 34):</span>
                      <button
                        className="btn btn-xs btn-primary"
                        onClick={() => void updateActiveVariant({ mexicoEntranceMarch: 'toque-bandera' })}
                      >
                        Confirmar Toque de Bandera (p. 27)
                      </button>
                      <button
                        className="btn btn-xs"
                        onClick={() =>
                          void updateActiveVariant({ mexicoEntranceMarch: 'dios-guarde-instrumental' })
                        }
                      >
                        Confirmar Dios Guarde a México (p. 34)
                      </button>
                    </div>
                  )}
                  {activeProgram.templateId === 'investidura' && (
                    <div className="row-wrap" style={{ gap: 8 }}>
                      <span>Ubicación Clases Agrupadas (p. 29):</span>
                      <button
                        className="btn btn-xs"
                        onClick={() =>
                          void updateActiveVariant({ clasesAgrupadasLocation: 'end-of-investidura' })
                        }
                      >
                        Al final de Investidura
                      </button>
                      <button
                        className="btn btn-xs"
                        onClick={() =>
                          void updateActiveVariant({ clasesAgrupadasLocation: 'recognitions' })
                        }
                      >
                        En Reconocimientos
                      </button>
                    </div>
                  )}
                </div>
              )}

              {preflight && (
                <div
                  className={`notice-banner ${
                    preflight.readyToGoLive ? 'notice-success' : 'notice-warn'
                  }`}
                >
                  <strong>Preflight:</strong> {preflight.enabledBlocks} bloques activos ·{' '}
                  {preflight.totalCues} cues · {preflight.missingAssets.length} recurso(s) pendiente(s).
                </div>
              )}

              {/* Add Manual Step Form (PRG-02) */}
              <form onSubmit={(e) => void handleAddManualBlock(e)} className="row-wrap" style={{ gap: 6 }}>
                <input
                  className="input"
                  style={{ flex: 2, minWidth: 160 }}
                  placeholder="Añadir paso manual / acto físico (ej. Oración pastoral)"
                  value={manualBlockTitle}
                  onChange={(e) => setManualBlockTitle(e.target.value)}
                />
                <input
                  className="input"
                  style={{ width: 70 }}
                  type="number"
                  min={0}
                  placeholder="Min"
                  value={manualBlockMins}
                  onChange={(e) => setManualBlockMins(e.target.value)}
                />
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 140 }}
                  placeholder="Nota privada opcional"
                  value={manualBlockNotes}
                  onChange={(e) => setManualBlockNotes(e.target.value)}
                />
                <button type="submit" className="btn btn-xs btn-primary">
                  + Paso manual
                </button>
              </form>

              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: 42 }}>Activo</th>
                    <th>Bloque</th>
                    <th style={{ width: 76 }}>Min</th>
                    <th style={{ width: 64 }}>Cues</th>
                    <th style={{ width: 96 }}>Operativo</th>
                  </tr>
                </thead>
                <tbody>
                  {activeProgram.blocks.map((blk) => {
                    const isDone =
                      blk.subcues.length > 0 &&
                      blk.subcues.every((c) => c.operationalStatus === 'done');
                    return (
                      <tr
                        key={blk.id}
                        style={isDone ? { opacity: 0.72, background: 'rgba(64,201,138,0.08)' } : undefined}
                      >
                        <td>
                          <input
                            type="checkbox"
                            checked={blk.enabled}
                            onChange={() => void toggleBlock(blk.id)}
                          />
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>
                            {blk.order}. {blk.title}{' '}
                            {isDone && <span className="badge badge-live">Realizado</span>}
                          </div>
                          {blk.notes && (
                            <div className="muted" style={{ fontSize: 11 }}>{blk.notes}</div>
                          )}
                        </td>
                        <td>{blk.plannedMinutes !== null ? `${blk.plannedMinutes} min` : '—'}</td>
                        <td>{blk.subcues.length}</td>
                        <td>
                          <button
                            className={`btn btn-xs ${isDone ? 'btn-live' : ''}`}
                            onClick={() => void toggleBlockDone(blk.id)}
                            title="Marcar realizado (estado operativo, no modifica Programa al aire)"
                          >
                            {isDone ? '✓ Listo' : 'Realizado'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
