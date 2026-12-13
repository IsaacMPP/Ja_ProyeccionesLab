// =============================================================================
// JA PROYECCIONES LAB — Fixed Right Queue Panel (below Multipantalla strip)
// Cleanly switches between "Programa de culto" and "Lista musical"
// =============================================================================

import React, { useState } from 'react';
import type {
  Asset,
  Candidate,
  Cue,
  HymnalMediaItem,
  LiveState,
  Playlist,
  PlaylistMode,
  Program,
  ScenePayload,
  Slide,
  Song,
} from '../../shared/types';
import { buildSceneFromCue } from '../sceneBuilder';
import {
  getActiveDragItem,
  hasDragItem,
  isPlaylistCompatibleDrag,
  readDragItem,
  type DragItemPayload,
} from '../dragPayload';

interface Props {
  activeTab: 'programa' | 'lista';
  onTabChange: (tab: 'programa' | 'lista') => void;
  liveState: LiveState;
  programs: Program[];
  activeProgram: Program | null;
  playlists: Playlist[];
  activePlaylist: Playlist | null;
  onSelectProgram: (programId: string) => void;
  onSelectPlaylist: (playlistId: string) => void;
  onOpenManualPage: (page: number) => void;
  onOpenModule: (mod: 'ceremonias' | 'listas') => void;
  onSavePlaylist: (pl: Playlist) => Promise<void>;
  onSaveProgram: (prog: Program) => Promise<void>;
  onDropItemToProgram: (item: DragItemPayload) => void;
  onDropItemToPlaylist: (item: DragItemPayload) => void;
  sceneCtx: {
    assetsById: Map<string, Asset>;
    slidesById: Map<string, Slide>;
    candidatesById: Map<string, Candidate>;
    songsById: Map<string, Song>;
    hymnalItemsById: Map<string, HymnalMediaItem>;
    allCandidates: Candidate[];
    defaultAspectFit: 'contain' | 'cover';
  };
  onPrepareScene: (scene: ScenePayload, selection?: { blockId?: string; cueId?: string }) => void;
  onPublishScene: (scene: ScenePayload, selection?: { blockId?: string; cueId?: string }) => void;
  onStepProgramCue: (direction: 'prev' | 'next') => void;
}

const MODE_LABELS: { id: PlaylistMode; label: string; icon: string }[] = [
  { id: 'normal', label: 'Normal', icon: '➡' },
  { id: 'shuffle', label: 'Aleatorio', icon: '🔀' },
  { id: 'repeat-list', label: 'Repetir lista', icon: '🔁' },
  { id: 'repeat-one', label: 'Repetir 1', icon: '🔂' },
];

export const SideQueuePanel: React.FC<Props> = ({
  activeTab,
  onTabChange,
  liveState,
  programs,
  activeProgram,
  playlists,
  activePlaylist,
  onSelectProgram,
  onSelectPlaylist,
  onOpenManualPage,
  onOpenModule,
  onSavePlaylist,
  onSaveProgram,
  onDropItemToProgram,
  onDropItemToPlaylist,
  sceneCtx,
  onPrepareScene,
  onPublishScene,
  onStepProgramCue,
}) => {
  const [dragTarget, setDragTarget] = useState<'programa' | 'lista' | null>(null);
  const [dragRejectedLista, setDragRejectedLista] = useState(false);
  // Internal drag-and-drop reorder state for cues & playlist entries
  const [draggingCue, setDraggingCue] = useState<{ blockId: string; cueId: string } | null>(null);
  const [cueDropTarget, setCueDropTarget] = useState<{
    blockId: string;
    cueId: string;
    position: 'top' | 'bottom';
  } | null>(null);
  const [draggingEntryId, setDraggingEntryId] = useState<string | null>(null);
  const [entryDropTarget, setEntryDropTarget] = useState<{
    entryId: string;
    position: 'top' | 'bottom';
  } | null>(null);

  const reorderProgramCue = async (
    srcBlockId: string,
    srcCueId: string,
    dstBlockId: string,
    dstCueId: string,
    position: 'top' | 'bottom'
  ) => {
    if (!activeProgram) return;
    if (srcBlockId === dstBlockId && srcCueId === dstCueId) return;
    let movedCue: Cue | null = null;
    const withoutSrc = activeProgram.blocks.map((b) => {
      if (b.id !== srcBlockId) return b;
      const found = b.subcues.find((c) => c.id === srcCueId);
      if (found) movedCue = found;
      return { ...b, subcues: b.subcues.filter((c) => c.id !== srcCueId) };
    });
    if (!movedCue) return;
    const nextBlocks = withoutSrc.map((b) => {
      if (b.id !== dstBlockId) return b;
      const idx = b.subcues.findIndex((c) => c.id === dstCueId);
      if (idx < 0) return b;
      const insertAt = position === 'bottom' ? idx + 1 : idx;
      const nextSubcues = [...b.subcues];
      nextSubcues.splice(insertAt, 0, movedCue!);
      return {
        ...b,
        subcues: nextSubcues.map((c, i) => ({ ...c, order: i + 1 })),
      };
    });
    await onSaveProgram({ ...activeProgram, blocks: nextBlocks, updatedAt: new Date().toISOString() });
  };

  const reorderPlaylistEntry = async (
    srcEntryId: string,
    dstEntryId: string,
    position: 'top' | 'bottom'
  ) => {
    if (!activePlaylist || srcEntryId === dstEntryId) return;
    const srcIdx = activePlaylist.entries.findIndex((e) => e.id === srcEntryId);
    if (srcIdx < 0) return;
    const nextEntries = [...activePlaylist.entries];
    const [moved] = nextEntries.splice(srcIdx, 1);
    const dstIdx = nextEntries.findIndex((e) => e.id === dstEntryId);
    if (dstIdx < 0) return;
    nextEntries.splice(position === 'bottom' ? dstIdx + 1 : dstIdx, 0, moved);
    await onSavePlaylist({
      ...activePlaylist,
      entries: nextEntries,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDragOverTarget = (target: 'programa' | 'lista') => (e: React.DragEvent) => {
    if (!hasDragItem(e)) return;
    e.preventDefault();
    if (target === 'lista') {
      const allowed = isPlaylistCompatibleDrag(getActiveDragItem(), sceneCtx.assetsById);
      e.dataTransfer.dropEffect = allowed ? 'copy' : 'none';
      if (dragRejectedLista !== !allowed) setDragRejectedLista(!allowed);
    } else {
      e.dataTransfer.dropEffect = 'copy';
      if (dragRejectedLista) setDragRejectedLista(false);
    }
    if (dragTarget !== target) setDragTarget(target);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    const next = e.relatedTarget as Node | null;
    if (next && e.currentTarget.contains(next)) return;
    setDragTarget(null);
    setDragRejectedLista(false);
  };

  const handleDropOnTarget = (target: 'programa' | 'lista') => (e: React.DragEvent) => {
    e.preventDefault();
    setDragTarget(null);
    setDragRejectedLista(false);
    const payload = readDragItem(e);
    if (!payload) return;
    if (target === 'programa') onDropItemToProgram(payload);
    else onDropItemToPlaylist(payload);
  };

  const removeCueFromProgram = async (blockId: string, cueId: string) => {
    if (!activeProgram) return;
    const nextBlocks = activeProgram.blocks.map((b) =>
      b.id === blockId ? { ...b, subcues: b.subcues.filter((c) => c.id !== cueId) } : b
    );
    await onSaveProgram({ ...activeProgram, blocks: nextBlocks, updatedAt: new Date().toISOString() });
  };

  const removeEntryFromPlaylist = async (entryId: string) => {
    if (!activePlaylist) return;
    await onSavePlaylist({
      ...activePlaylist,
      entries: activePlaylist.entries.filter((e) => e.id !== entryId),
      updatedAt: new Date().toISOString(),
    });
  };
  // Find currently selected cue for private operator notes
  let selectedCue: Cue | null = null;
  if (activeProgram && liveState.selectedCueId) {
    for (const blk of activeProgram.blocks) {
      const found = blk.subcues.find((c) => c.id === liveState.selectedCueId);
      if (found) {
        selectedCue = found;
        break;
      }
    }
  }

  return (
    <aside className="side-queue-panel" aria-label="Cola de Programa y Lista musical">
      <div className="side-queue-tabs">
        <button
          className={`side-queue-tab ${activeTab === 'programa' ? 'active' : ''} ${
            dragTarget === 'programa' ? 'is-drop-hover' : ''
          }`}
          onClick={() => onTabChange('programa')}
          onDragOver={handleDragOverTarget('programa')}
          onDragLeave={handleDragLeave}
          onDrop={handleDropOnTarget('programa')}
          title="Suelta cualquier elemento aquí para agregarlo al Programa de culto"
        >
          Programa de culto
        </button>
        <button
          className={`side-queue-tab ${activeTab === 'lista' ? 'active' : ''} ${
            dragTarget === 'lista'
              ? dragRejectedLista
                ? 'is-drop-rejected'
                : 'is-drop-hover'
              : ''
          }`}
          onClick={() => onTabChange('lista')}
          onDragOver={handleDragOverTarget('lista')}
          onDragLeave={handleDragLeave}
          onDrop={handleDropOnTarget('lista')}
          title="Solo videos, audios, himnos, cantos o YouTube (no imágenes ni textos)"
        >
          Lista musical
        </button>
      </div>

      {activeTab === 'programa' ? (
        <>
          <div style={{ padding: '8px 8px 4px', display: 'flex', gap: 6 }}>
            <select
              className="select"
              style={{ flex: 1, minWidth: 0, fontSize: 12 }}
              value={activeProgram?.id ?? ''}
              onChange={(e) => onSelectProgram(e.target.value)}
              aria-label="Seleccionar programa de culto"
            >
              <option value="">— Sin programa activo —</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <button
              className="btn btn-xs btn-primary"
              onClick={() => onOpenModule('ceremonias')}
              title="Crear o editar ceremonia"
            >
              +
            </button>
          </div>

          <div
            className={`side-queue-body ${dragTarget === 'programa' ? 'is-drop-zone-active' : ''}`}
            onDragOver={handleDragOverTarget('programa')}
            onDragLeave={handleDragLeave}
            onDrop={handleDropOnTarget('programa')}
          >
            {dragTarget === 'programa' && (
              <div className="drop-hint-banner">
                ⬇ Suelta aquí para agregar al Programa de culto
              </div>
            )}
            {!activeProgram ? (
              <div className="panel" style={{ textAlign: 'center', marginTop: 12 }}>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>Sin programa activo</div>
                <p className="muted" style={{ fontSize: 11.5, margin: '0 0 10px' }}>
                  Arrastra aquí cualquier himno, video, versículo, imagen o plantilla (se creará un Programa automáticamente).
                </p>
                <button className="btn btn-sm btn-primary" onClick={() => onOpenModule('ceremonias')}>
                  Preparar ceremonia
                </button>
              </div>
            ) : (
              activeProgram.blocks
                .filter((b) => b.enabled)
                .map((block) => (
                  <div key={block.id} className="queue-block-card">
                    <div className="between">
                      <span style={{ fontWeight: 700, fontSize: 11.5 }}>
                        {block.order}. {block.title}
                      </span>
                      {block.plannedMinutes !== null && (
                        <span className="badge">{block.plannedMinutes} min</span>
                      )}
                    </div>

                    {block.subcues
                      .filter((c) => c.enabled)
                      .map((cue) => {
                        const isSelected = liveState.selectedCueId === cue.id;
                        const isLive = liveState.liveCueId === cue.id;
                        const scene = buildSceneFromCue(cue, {
                          ...sceneCtx,
                          blockId: block.id,
                          program: activeProgram,
                        });
                        const isDraggingThis =
                          draggingCue?.blockId === block.id && draggingCue?.cueId === cue.id;
                        const dropPos =
                          cueDropTarget?.blockId === block.id && cueDropTarget?.cueId === cue.id
                            ? cueDropTarget.position
                            : null;
                        return (
                          <div
                            key={cue.id}
                            draggable
                            className={`queue-cue-row ${isSelected ? 'is-selected' : ''} ${
                              isLive ? 'is-live' : ''
                            } ${isDraggingThis ? 'is-dragging' : ''} ${
                              dropPos === 'top'
                                ? 'is-drag-over-top'
                                : dropPos === 'bottom'
                                ? 'is-drag-over-bottom'
                                : ''
                            }`}
                            onDragStart={(e) => {
                              e.stopPropagation();
                              setDraggingCue({ blockId: block.id, cueId: cue.id });
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', cue.title);
                            }}
                            onDragOver={(e) => {
                              if (!draggingCue) return;
                              e.preventDefault();
                              e.stopPropagation();
                              const rect = e.currentTarget.getBoundingClientRect();
                              const pos: 'top' | 'bottom' =
                                e.clientY - rect.top > rect.height / 2 ? 'bottom' : 'top';
                              if (
                                cueDropTarget?.blockId !== block.id ||
                                cueDropTarget?.cueId !== cue.id ||
                                cueDropTarget?.position !== pos
                              ) {
                                setCueDropTarget({ blockId: block.id, cueId: cue.id, position: pos });
                              }
                            }}
                            onDrop={(e) => {
                              if (!draggingCue) return;
                              e.preventDefault();
                              e.stopPropagation();
                              const pos = cueDropTarget?.position ?? 'bottom';
                              const src = draggingCue;
                              setDraggingCue(null);
                              setCueDropTarget(null);
                              void reorderProgramCue(src.blockId, src.cueId, block.id, cue.id, pos);
                            }}
                            onDragEnd={() => {
                              setDraggingCue(null);
                              setCueDropTarget(null);
                            }}
                            onClick={() =>
                              onPrepareScene(scene, { blockId: block.id, cueId: cue.id })
                            }
                          >
                            <span className="queue-drag-handle" title="Arrastra para reordenar en el programa">
                              ⋮⋮
                            </span>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: isLive || isSelected ? 700 : 500,
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                                title={cue.title}
                              >
                                {cue.title}
                              </div>
                              {scene.missingWarning && (
                                <div style={{ fontSize: 10, color: '#FCD34D' }}>Pendiente</div>
                              )}
                            </div>

                            <div className="row" style={{ gap: 3 }}>
                              <button
                                className="btn btn-xs btn-primary"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onPublishScene(scene, { blockId: block.id, cueId: cue.id });
                                }}
                                title="Proyectar este cue"
                              >
                                ▶
                              </button>
                              <button
                                className="btn btn-xs btn-ghost"
                                style={{ padding: '2px 4px', color: '#FCA5A5' }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void removeCueFromProgram(block.id, cue.id);
                                }}
                                title="Quitar del programa"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                ))
            )}
          </div>

          {selectedCue && (selectedCue.notes || (selectedCue.sourcePages && selectedCue.sourcePages.length > 0)) && (
            <div
              style={{
                padding: '7px 8px',
                borderTop: '1px solid var(--border-subtle)',
                background: '#0C223D',
                fontSize: 11,
                maxHeight: 96,
                overflowY: 'auto',
              }}
            >
              <div className="between" style={{ marginBottom: 3 }}>
                <strong style={{ color: 'var(--accent-gold)' }}>Notas privadas del operador</strong>
                {selectedCue.sourcePages && selectedCue.sourcePages.length > 0 && (
                  <button
                    className="btn btn-xs btn-ghost"
                    onClick={() => onOpenManualPage(selectedCue!.sourcePages![0])}
                  >
                    Manual p. {selectedCue.sourcePages.join(', ')}
                  </button>
                )}
              </div>
              <div style={{ color: 'var(--text-secondary)' }}>{selectedCue.notes}</div>
            </div>
          )}

          <div className="side-queue-footer">
            <div className="bridge-grid-2">
              <button
                className="btn btn-sm"
                disabled={!activeProgram}
                onClick={() => onStepProgramCue('prev')}
                title="Cue anterior (Ctrl+←)"
              >
                ← Anterior
              </button>
              <button
                className="btn btn-sm btn-primary"
                disabled={!activeProgram}
                onClick={() => onStepProgramCue('next')}
                title="Siguiente cue (Ctrl+→)"
              >
                Siguiente →
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          <div style={{ padding: '8px 8px 4px', display: 'flex', gap: 6 }}>
            <select
              className="select"
              style={{ flex: 1, minWidth: 0, fontSize: 12 }}
              value={activePlaylist?.id ?? ''}
              onChange={(e) => onSelectPlaylist(e.target.value)}
              aria-label="Seleccionar lista musical"
            >
              <option value="">— Seleccionar lista —</option>
              {playlists.map((pl) => (
                <option key={pl.id} value={pl.id}>
                  {pl.name} ({pl.entries.length})
                </option>
              ))}
            </select>
            <button
              className="btn btn-xs btn-primary"
              onClick={() => onOpenModule('listas')}
              title="Gestionar listas de reproducción"
            >
              Gestionar
            </button>
          </div>

          {activePlaylist && (
            <div style={{ padding: '4px 8px', display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {MODE_LABELS.map((m) => (
                <button
                  key={m.id}
                  className={`btn btn-xs ${activePlaylist.mode === m.id ? 'btn-active-toggle' : ''}`}
                  onClick={() => void onSavePlaylist({ ...activePlaylist, mode: m.id })}
                  title={`Modo ${m.label} (no reinicia pista actual)`}
                >
                  {m.icon}
                </button>
              ))}
              <span className={`badge ${activePlaylist.autoPublish ? 'badge-warn' : ''}`}>
                {activePlaylist.autoPublish ? 'Auto-emitir ON' : 'Solo preparar'}
              </span>
            </div>
          )}

          <div
            className={`side-queue-body ${
              dragTarget === 'lista'
                ? dragRejectedLista
                  ? 'is-drop-zone-rejected'
                  : 'is-drop-zone-active'
                : ''
            }`}
            onDragOver={handleDragOverTarget('lista')}
            onDragLeave={handleDragLeave}
            onDrop={handleDropOnTarget('lista')}
          >
            {dragTarget === 'lista' && (
              <div
                className={`drop-hint-banner ${dragRejectedLista ? 'is-rejected' : 'is-playlist'}`}
              >
                {dragRejectedLista
                  ? '⛔ Lista musical solo acepta videos y audios (suelta imágenes o textos en Programa de culto)'
                  : '⬇ Suelta aquí para agregar a Lista musical'}
              </div>
            )}
            {!activePlaylist ? (
              <div className="panel" style={{ textAlign: 'center', marginTop: 12 }}>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>Sin lista seleccionada</div>
                <p className="muted" style={{ fontSize: 11.5, margin: '0 0 10px' }}>
                  Solo videos, audios, himnos, cantos y YouTube (imágenes y textos van en Programa de culto).
                </p>
                <button className="btn btn-sm btn-primary" onClick={() => onOpenModule('listas')}>
                  Abrir Listas
                </button>
              </div>
            ) : activePlaylist.entries.length === 0 ? (
              <div className="muted" style={{ textAlign: 'center', padding: 14, fontSize: 12 }}>
                Lista vacía. Arrastra aquí himnos, videos o audios, o usa «+ Lista».
              </div>
            ) : (
              activePlaylist.entries.map((entry, idx) => {
                const isActive =
                  liveState.playlistRuntime.activePlaylistId === activePlaylist.id &&
                  liveState.playlistRuntime.activeEntryId === entry.id;
                const isDraggingThis = draggingEntryId === entry.id;
                const dropPos =
                  entryDropTarget?.entryId === entry.id ? entryDropTarget.position : null;
                return (
                  <div
                    key={entry.id}
                    draggable
                    className={`queue-cue-row ${isActive ? 'is-live' : ''} ${
                      isDraggingThis ? 'is-dragging' : ''
                    } ${
                      dropPos === 'top'
                        ? 'is-drag-over-top'
                        : dropPos === 'bottom'
                        ? 'is-drag-over-bottom'
                        : ''
                    }`}
                    onDragStart={(e) => {
                      e.stopPropagation();
                      setDraggingEntryId(entry.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', entry.title);
                    }}
                    onDragOver={(e) => {
                      if (!draggingEntryId) return;
                      e.preventDefault();
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      const pos: 'top' | 'bottom' =
                        e.clientY - rect.top > rect.height / 2 ? 'bottom' : 'top';
                      if (
                        entryDropTarget?.entryId !== entry.id ||
                        entryDropTarget?.position !== pos
                      ) {
                        setEntryDropTarget({ entryId: entry.id, position: pos });
                      }
                    }}
                    onDrop={(e) => {
                      if (!draggingEntryId) return;
                      e.preventDefault();
                      e.stopPropagation();
                      const pos = entryDropTarget?.position ?? 'bottom';
                      const srcId = draggingEntryId;
                      setDraggingEntryId(null);
                      setEntryDropTarget(null);
                      void reorderPlaylistEntry(srcId, entry.id, pos);
                    }}
                    onDragEnd={() => {
                      setDraggingEntryId(null);
                      setEntryDropTarget(null);
                    }}
                    onClick={() =>
                      void window.jaProyecciones.playlistPlayEntry({
                        playlistId: activePlaylist.id,
                        entryId: entry.id,
                        publishNow: false,
                      })
                    }
                  >
                    <span className="queue-drag-handle" title="Arrastra para reordenar en la lista">
                      ⋮⋮
                    </span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: 11.5,
                          fontWeight: isActive ? 700 : 500,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {idx + 1}. {entry.title}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                        {entry.audioOnly ? 'Solo audio' : entry.kind.toUpperCase()}
                        {entry.loopVideo ? ' · Bucle' : ''}
                      </div>
                    </div>
                    <div className="row" style={{ gap: 3 }}>
                      <button
                        className="btn btn-xs btn-primary"
                        onClick={(e) => {
                          e.stopPropagation();
                          void window.jaProyecciones.playlistPlayEntry({
                            playlistId: activePlaylist.id,
                            entryId: entry.id,
                            publishNow: true,
                          });
                        }}
                        title="Emitir esta entrada ahora"
                      >
                        ▶
                      </button>
                      <button
                        className="btn btn-xs btn-ghost"
                        style={{ padding: '2px 4px', color: '#FCA5A5' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          void removeEntryFromPlaylist(entry.id);
                        }}
                        title="Quitar de la lista"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="side-queue-footer">
            {liveState.playlistRuntime.lastStatusMessage && (
              <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                {liveState.playlistRuntime.lastStatusMessage}
              </div>
            )}
            <div className="row" style={{ gap: 5 }}>
              <button
                className="btn btn-xs"
                style={{ flex: 1 }}
                disabled={!activePlaylist || activePlaylist.entries.length === 0}
                onClick={() =>
                  activePlaylist &&
                  void window.jaProyecciones.playlistStep({
                    playlistId: activePlaylist.id,
                    direction: 'prev',
                  })
                }
              >
                ⏮ Ant
              </button>
              <button
                className="btn btn-xs btn-danger"
                onClick={() => void window.jaProyecciones.playlistStop()}
              >
                ⏹
              </button>
              <button
                className="btn btn-xs btn-primary"
                style={{ flex: 1 }}
                disabled={!activePlaylist || activePlaylist.entries.length === 0}
                onClick={() =>
                  activePlaylist &&
                  void window.jaProyecciones.playlistStep({
                    playlistId: activePlaylist.id,
                    direction: 'next',
                  })
                }
              >
                Sig ⏭
              </button>
            </div>
          </div>
        </>
      )}
    </aside>
  );
};
