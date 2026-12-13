// =============================================================================
// JA PROYECCIONES LAB — Módulo Listas de Reproducción (Sección 9, T17–T19)
// Separado del Programa de culto; 4 modos sin reiniciar pista; autoPublish opt-in
// =============================================================================

import React, { useState } from 'react';
import type { LiveState, Playlist, PlaylistEntry, PlaylistMode } from '../../shared/types';

interface Props {
  playlists: Playlist[];
  activePlaylistId: string | null;
  liveState: LiveState;
  onSelectPlaylist: (id: string) => void;
  onSavePlaylist: (playlist: Playlist) => Promise<void>;
  onDeletePlaylist: (id: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

const MODES: { id: PlaylistMode; label: string; desc: string }[] = [
  { id: 'normal', label: 'Normal', desc: 'Avanza en orden y se detiene al final' },
  { id: 'shuffle', label: 'Aleatorio', desc: 'Orden aleatorio sin repetir ronda' },
  { id: 'repeat-list', label: 'Repetir lista', desc: 'Reinicia al llegar a la última pista' },
  { id: 'repeat-one', label: 'Repetir canción', desc: 'Repite únicamente la pista actual' },
];

export const ListasView: React.FC<Props> = ({
  playlists,
  activePlaylistId,
  liveState,
  onSelectPlaylist,
  onSavePlaylist,
  onDeletePlaylist,
  onNotify,
}) => {
  const [newName, setNewName] = useState('');
  const selected = playlists.find((p) => p.id === activePlaylistId) ?? playlists[0] ?? null;
  const projectionOutputs = liveState.outputs.filter((o) => o.role !== 'operator');

  const handleCreate = async () => {
    const name = newName.trim() || `Lista ${playlists.length + 1}`;
    const principal = projectionOutputs.find((o) => o.role === 'principal');
    const created: Playlist = {
      id: `pl-${Date.now()}`,
      name,
      mode: 'normal',
      autoNext: true,
      autoPublish: false, // T18: ALWAYS false by default!
      targetOutputIds: principal ? [principal.id] : [],
      entries: [],
      updatedAt: new Date().toISOString(),
    };
    await onSavePlaylist(created);
    onSelectPlaylist(created.id);
    setNewName('');
    onNotify(`Lista «${name}» creada (auto-emitir desactivado por seguridad).`);
  };

  const handleDuplicate = async () => {
    if (!selected) return;
    const copy: Playlist = {
      ...selected,
      id: `pl-${Date.now()}`,
      name: `${selected.name} (copia)`,
      autoPublish: false,
      updatedAt: new Date().toISOString(),
    };
    await onSavePlaylist(copy);
    onSelectPlaylist(copy.id);
    onNotify(`Lista duplicada como «${copy.name}».`);
  };

  const moveEntry = async (idx: number, dir: -1 | 1) => {
    if (!selected) return;
    const target = idx + dir;
    if (target < 0 || target >= selected.entries.length) return;
    const next = [...selected.entries];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    await onSavePlaylist({ ...selected, entries: next });
  };

  const updateEntry = async (entryId: string, patch: Partial<PlaylistEntry>) => {
    if (!selected) return;
    await onSavePlaylist({
      ...selected,
      entries: selected.entries.map((e) => (e.id === entryId ? { ...e, ...patch } : e)),
    });
  };

  const removeEntry = async (entryId: string) => {
    if (!selected) return;
    await onSavePlaylist({
      ...selected,
      entries: selected.entries.filter((e) => e.id !== entryId),
    });
  };

  const toggleTargetOutput = async (outputId: string) => {
    if (!selected) return;
    const set = new Set(selected.targetOutputIds);
    if (set.has(outputId)) set.delete(outputId);
    else set.add(outputId);
    await onSavePlaylist({ ...selected, targetOutputIds: Array.from(set) });
  };

  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="panel between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 className="panel-title">Listas de Reproducción Musical / Audiovisual</h2>
          <p className="panel-subtitle">
            Totalmente separadas del Programa de culto. Cambiar de modo nunca reinicia la pista actual; el avance automático solo emite en vivo si activas «Auto-emitir» explícitamente.
          </p>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <input
            className="input"
            placeholder="Nombre de nueva lista..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <button className="btn btn-sm btn-primary" onClick={() => void handleCreate()}>
            + Crear lista
          </button>
        </div>
      </div>

      <div className="split-pane">
        {/* Playlists sidebar */}
        <div className="panel col">
          <strong>Listas guardadas ({playlists.length})</strong>
          {playlists.length === 0 ? (
            <div className="muted" style={{ fontSize: 12 }}>
              Crea tu primera lista arriba o usa «+ Lista» desde Himnario, Multimedia o YouTube.
            </div>
          ) : (
            playlists.map((pl) => (
              <div
                key={pl.id}
                className={`queue-cue-row ${selected?.id === pl.id ? 'is-selected' : ''}`}
                onClick={() => onSelectPlaylist(pl.id)}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {pl.name}
                  </div>
                  <div className="muted" style={{ fontSize: 10.5 }}>
                    {pl.entries.length} pistas · {pl.mode}
                  </div>
                </div>
                <button
                  className="btn btn-xs btn-danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm(`¿Eliminar la lista musical «${pl.name}»?`)) {
                      void onDeletePlaylist(pl.id);
                    }
                  }}
                  title="Eliminar lista musical"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </div>

        {/* Selected Playlist Editor & Controls */}
        <div className="panel col">
          {!selected ? (
            <div className="muted" style={{ textAlign: 'center', padding: 20 }}>
              Selecciona o crea una lista a la izquierda.
            </div>
          ) : (
            <>
              <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 200, fontWeight: 700 }}
                  value={selected.name}
                  onChange={(e) => void onSavePlaylist({ ...selected, name: e.target.value })}
                />
                <div className="row" style={{ gap: 6 }}>
                  <button className="btn btn-xs" onClick={() => void handleDuplicate()}>
                    Duplicar
                  </button>
                  <button
                    className="btn btn-xs"
                    disabled={selected.entries.length === 0}
                    onClick={() =>
                      void window.jaProyecciones.playlistStep({
                        playlistId: selected.id,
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
                    ⏹ Detener
                  </button>
                  <button
                    className="btn btn-xs btn-primary"
                    disabled={selected.entries.length === 0}
                    onClick={() =>
                      void window.jaProyecciones.playlistStep({
                        playlistId: selected.id,
                        direction: 'next',
                      })
                    }
                  >
                    Sig ⏭
                  </button>
                </div>
              </div>

              {/* 4 Exclusive Modes (T17) */}
              <div className="row-wrap" style={{ gap: 8 }}>
                <div className="segmented">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      className={`segmented-btn ${selected.mode === m.id ? 'active' : ''}`}
                      onClick={() => void onSavePlaylist({ ...selected, mode: m.id })}
                      title={m.desc}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <label className="row" style={{ fontSize: 12, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={selected.autoNext}
                    onChange={(e) =>
                      void onSavePlaylist({ ...selected, autoNext: e.target.checked })
                    }
                  />
                  Avance automático al terminar (autoNext)
                </label>

                <label
                  className="row"
                  style={{
                    fontSize: 12,
                    cursor: 'pointer',
                    color: selected.autoPublish ? '#FCD34D' : 'var(--text-secondary)',
                  }}
                  title="Desactivado por defecto: solo prepara en Vista Previa. Actívalo únicamente si deseas publicación automática en salidas seleccionadas."
                >
                  <input
                    type="checkbox"
                    checked={selected.autoPublish}
                    onChange={(e) =>
                      void onSavePlaylist({ ...selected, autoPublish: e.target.checked })
                    }
                  />
                  Auto-emitir en vivo (opt-in)
                </label>
              </div>

              {/* Target outputs for playlist autoPublish */}
              {projectionOutputs.length > 0 && (
                <div className="row-wrap" style={{ gap: 8, fontSize: 11.5 }}>
                  <span className="muted">Salidas destino de esta lista:</span>
                  {projectionOutputs.map((out) => (
                    <label key={out.id} className="row" style={{ gap: 4, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={selected.targetOutputIds.includes(out.id)}
                        onChange={() => void toggleTargetOutput(out.id)}
                      />
                      {out.label}
                    </label>
                  ))}
                </div>
              )}

              {/* Entries table */}
              {selected.entries.length === 0 ? (
                <div className="notice-banner">
                  Esta lista no tiene pistas todavía. Agrega himnos, cantos, audio, videos o YouTube con el botón «+ Lista» desde sus módulos.
                </div>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: 34 }}>#</th>
                      <th>Título</th>
                      <th style={{ width: 82 }}>Tipo</th>
                      <th style={{ width: 92 }}>Solo audio</th>
                      <th style={{ width: 72 }}>Bucle</th>
                      <th style={{ width: 170 }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.entries.map((entry, idx) => {
                      const isActive =
                        liveState.playlistRuntime.activePlaylistId === selected.id &&
                        liveState.playlistRuntime.activeEntryId === entry.id;
                      return (
                        <tr key={entry.id} style={isActive ? { background: 'rgba(64,201,138,0.12)' } : undefined}>
                          <td>{idx + 1}</td>
                          <td style={{ fontWeight: isActive ? 700 : 500 }}>{entry.title}</td>
                          <td>
                            <span className="badge">{entry.kind}</span>
                          </td>
                          <td>
                            <input
                              type="checkbox"
                              disabled={entry.kind === 'youtube'}
                              checked={Boolean(entry.audioOnly)}
                              onChange={(e) => void updateEntry(entry.id, { audioOnly: e.target.checked })}
                            />
                          </td>
                          <td>
                            <input
                              type="checkbox"
                              checked={Boolean(entry.loopVideo)}
                              onChange={(e) => void updateEntry(entry.id, { loopVideo: e.target.checked })}
                            />
                          </td>
                          <td>
                            <div className="row" style={{ gap: 3 }}>
                              <button
                                className="btn btn-xs"
                                onClick={() =>
                                  void window.jaProyecciones.playlistPlayEntry({
                                    playlistId: selected.id,
                                    entryId: entry.id,
                                    publishNow: false,
                                  })
                                }
                              >
                                Previa
                              </button>
                              <button
                                className="btn btn-xs btn-primary"
                                onClick={() =>
                                  void window.jaProyecciones.playlistPlayEntry({
                                    playlistId: selected.id,
                                    entryId: entry.id,
                                    publishNow: true,
                                  })
                                }
                              >
                                ▶
                              </button>
                              <button className="btn btn-xs" onClick={() => void moveEntry(idx, -1)}>
                                ↑
                              </button>
                              <button className="btn btn-xs" onClick={() => void moveEntry(idx, 1)}>
                                ↓
                              </button>
                              <button
                                className="btn btn-xs btn-danger"
                                onClick={() => void removeEntry(entry.id)}
                              >
                                ✕
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
