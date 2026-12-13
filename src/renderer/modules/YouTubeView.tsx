// =============================================================================
// JA PROYECCIONES LAB — Módulo Biblioteca YouTube Oficial Visible (Sección 8, T20)
// Cuadrícula visual persistente estilo FreeShow / Himnario con miniaturas 16:9,
// búsqueda fija, arrastrar y soltar a Programa / Lista musical y embed oficial visible.
// Nunca descarga ni extrae audio oculto.
// =============================================================================

import React, { useMemo, useState } from 'react';
import type { SavedYouTubeVideo, ScenePayload, Settings } from '../../shared/types';
import { parseAndValidateYouTubeUrl } from '../../shared/youtube';
import { buildSceneFromYouTube } from '../sceneBuilder';
import { endDragItem, startDragItem } from '../dragPayload';

interface Props {
  settings: Settings;
  onUpdateSettings: (patch: Partial<Settings>) => Promise<void>;
  onPrepareScene: (scene: ScenePayload) => void;
  onPublishScene: (scene: ScenePayload) => void;
  onPlaySoloAudio?: (opts: { mediaUrl: string; title: string }) => void;
  onAddYouTubeToPlaylist: (entry: SavedYouTubeVideo) => void;
  onAddYouTubeToProgram?: (entry: SavedYouTubeVideo) => void;
  onNotify: (msg: string) => void;
}

function buildYouTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export const YouTubeView: React.FC<Props> = ({
  settings,
  onUpdateSettings,
  onPrepareScene,
  onPublishScene,
  onPlaySoloAudio,
  onAddYouTubeToPlaylist,
  onAddYouTubeToProgram,
  onNotify,
}) => {
  const savedVideos = settings.savedYouTubeVideos ?? [];
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [addFormOpen, setAddFormOpen] = useState(savedVideos.length === 0);
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [embedInspectVideo, setEmbedInspectVideo] = useState<SavedYouTubeVideo | null>(null);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return savedVideos;
    return savedVideos.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.videoId.toLowerCase().includes(q) ||
        v.originalUrl.toLowerCase().includes(q)
    );
  }, [savedVideos, search]);

  const saveVideoList = async (next: SavedYouTubeVideo[]) => {
    setBusy(true);
    try {
      await onUpdateSettings({ savedYouTubeVideos: next });
    } finally {
      setBusy(false);
    }
  };

  const handleAddVideo = async (projectNow = false, e?: React.FormEvent) => {
    e?.preventDefault();
    const res = parseAndValidateYouTubeUrl(urlInput);
    if (!res.ok || !res.videoId || !res.embedUrl || !res.originalUrl) {
      setValidationError(res.error ?? 'URL de YouTube inválida.');
      return;
    }

    setValidationError(null);
    const existing = savedVideos.find((v) => v.videoId === res.videoId);
    const entry: SavedYouTubeVideo = {
      videoId: res.videoId,
      title:
        titleInput.trim() ||
        existing?.title ||
        `Video YouTube (${res.videoId})`,
      embedUrl: res.embedUrl,
      originalUrl: res.originalUrl,
      thumbnailUrl: buildYouTubeThumbnailUrl(res.videoId),
      addedAt: new Date().toISOString(),
    };

    const nextList = [entry, ...savedVideos.filter((v) => v.videoId !== entry.videoId)];
    await saveVideoList(nextList);

    const scene = buildSceneFromYouTube(entry);
    if (projectNow) {
      onPublishScene(scene);
      onNotify(`«${entry.title}» guardado en biblioteca y proyectado.`);
    } else {
      onPrepareScene(scene);
      onNotify(`«${entry.title}» guardado en tu biblioteca de YouTube y listo en Vista Previa.`);
    }

    setUrlInput('');
    setTitleInput('');
    setAddFormOpen(false);
  };

  const handleRemoveVideo = async (video: SavedYouTubeVideo) => {
    const nextList = savedVideos.filter((v) => v.videoId !== video.videoId);
    await saveVideoList(nextList);
    if (embedInspectVideo?.videoId === video.videoId) {
      setEmbedInspectVideo(null);
    }
    onNotify(`«${video.title}» quitado de la biblioteca de YouTube.`);
  };

  const handleSaveRename = async (videoId: string) => {
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      setEditingVideoId(null);
      return;
    }
    const nextList = savedVideos.map((v) =>
      v.videoId === videoId ? { ...v, title: trimmed } : v
    );
    await saveVideoList(nextList);
    if (embedInspectVideo?.videoId === videoId) {
      setEmbedInspectVideo({ ...embedInspectVideo, title: trimmed });
    }
    setEditingVideoId(null);
    onNotify(`Título actualizado a «${trimmed}».`);
  };

  return (
    <div className="module-shell">
      {/* FIXED STICKY BAR — SEARCH & QUICK ADD ALWAYS ACCESSIBLE */}
      <div className="module-sticky-bar">
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="row" style={{ gap: 8 }}>
            <strong style={{ fontSize: 13.5 }}>▶ YouTube</strong>
            <span className="badge">{savedVideos.length} guardados</span>
            <span className="muted" style={{ fontSize: 11 }}>
              Embed oficial visible · Arrastra cualquier video a Programa o Lista musical
            </span>
          </div>
          <div className="row-wrap" style={{ gap: 6 }}>
            <button
              className={`btn btn-xs ${addFormOpen ? 'btn-active-toggle' : 'btn-primary'}`}
              onClick={() => setAddFormOpen((v) => !v)}
            >
              {addFormOpen ? '✕ Cerrar' : '+ Añadir'}
            </button>
          </div>
        </div>

        {/* Fixed Search + Grid/List Toggle */}
        <div className="between" style={{ gap: 8, flexWrap: 'wrap' }}>
          <div className="search-input-wrap" style={{ flex: 1, minWidth: 180 }}>
            <span className="search-input-icon">🔍</span>
            <input
              className="input search-input-field"
              placeholder="Buscar video guardado por título o ID... (Clic: Previa · Doble clic: Proyectar)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                className="search-clear-btn"
                onClick={() => setSearch('')}
                title="Limpiar búsqueda"
              >
                ✕
              </button>
            )}
          </div>

          <div className="row-wrap" style={{ gap: 6 }}>
            <span className="badge">{filteredVideos.length} elem.</span>
            <div className="segmented" style={{ padding: 1 }}>
              <button
                className={`segmented-btn ${viewMode === 'grid' ? 'active' : ''}`}
                style={{ padding: '3px 8px', fontSize: 11 }}
                onClick={() => setViewMode('grid')}
                title="Vista en cuadrícula"
              >
                ⊞
              </button>
              <button
                className={`segmented-btn ${viewMode === 'list' ? 'active' : ''}`}
                style={{ padding: '3px 8px', fontSize: 11 }}
                onClick={() => setViewMode('list')}
                title="Vista en lista"
              >
                ☰
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible Quick-Add Form */}
        {addFormOpen && (
          <form
            onSubmit={(e) => void handleAddVideo(false, e)}
            className="collapsible-inline-drawer col"
            style={{ gap: 7 }}
          >
            <div className="row-wrap" style={{ gap: 6 }}>
              <input
                className="input"
                style={{ flex: 2, minWidth: 240 }}
                placeholder="Pega URL oficial de YouTube (youtube.com/watch?v=... o youtu.be/...)"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
              />
              <input
                className="input"
                style={{ flex: 1, minWidth: 160 }}
                placeholder="Nombre del canto o video (ej. Yo voy)"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
              />
              <button type="submit" className="btn btn-xs btn-primary" disabled={busy}>
                + Guardar
              </button>
              <button
                type="button"
                className="btn btn-xs btn-live"
                disabled={busy}
                onClick={() => void handleAddVideo(true)}
              >
                ▶ Guardar y proyectar
              </button>
            </div>
            {validationError && (
              <div className="notice-banner notice-danger" style={{ padding: '5px 8px' }}>
                {validationError}
              </div>
            )}
          </form>
        )}
      </div>

      {/* SCROLLABLE LIBRARY AREA */}
      <div className="module-scroll-area">
        {/* Optional inline embed verification drawer */}
        {embedInspectVideo && (
          <div className="panel col" style={{ gap: 8 }}>
            <div className="between" style={{ flexWrap: 'wrap', gap: 6 }}>
              <div>
                <strong>{embedInspectVideo.title}</strong>
                <div className="muted mono" style={{ fontSize: 11 }}>
                  {embedInspectVideo.originalUrl}
                </div>
              </div>
              <div className="row-wrap" style={{ gap: 5 }}>
                <button
                  className="btn btn-xs btn-primary"
                  onClick={() => onPublishScene(buildSceneFromYouTube(embedInspectVideo))}
                >
                  ▶ Proyectar ahora
                </button>
                {onPlaySoloAudio && (
                  <button
                    className="btn btn-xs"
                    onClick={() =>
                      onPlaySoloAudio({
                        mediaUrl: embedInspectVideo.embedUrl,
                        title: `YouTube · ${embedInspectVideo.title}`,
                      })
                    }
                    title="Reproducir solo el audio en segundo plano sin cambiar la pantalla de proyección"
                  >
                    ♫ Solo audio
                  </button>
                )}
                <button
                  className="btn btn-xs"
                  onClick={() => onAddYouTubeToPlaylist(embedInspectVideo)}
                >
                  + Lista
                </button>
                {onAddYouTubeToProgram && (
                  <button
                    className="btn btn-xs"
                    onClick={() => onAddYouTubeToProgram(embedInspectVideo)}
                  >
                    + Prog
                  </button>
                )}
                <button
                  className="btn btn-xs"
                  onClick={() => setEmbedInspectVideo(null)}
                >
                  Ocultar visor
                </button>
              </div>
            </div>
            <div
              style={{
                width: '100%',
                maxWidth: 520,
                aspectRatio: '16 / 9',
                background: '#000',
                borderRadius: 6,
                overflow: 'hidden',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <iframe
                src={embedInspectVideo.embedUrl}
                title={embedInspectVideo.title}
                style={{ width: '100%', height: '100%', border: 'none' }}
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          </div>
        )}

        {/* Library Grid / List */}
        {filteredVideos.length === 0 ? (
          <div className="panel" style={{ textAlign: 'center', padding: 28 }}>
            <div style={{ fontSize: 28, marginBottom: 6, color: 'var(--accent-gold)' }}>▶</div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>
              {savedVideos.length === 0
                ? 'Aún no tienes videos de YouTube guardados'
                : 'Ningún video coincide con tu búsqueda'}
            </div>
            <p className="muted" style={{ margin: '0 0 12px', fontSize: 12 }}>
              Agrega tus cantos tema, himnos o videos oficiales con «+ Añadir» para tenerlos siempre listos en cuadrícula como en el Himnario.
            </p>
            {!addFormOpen && (
              <button className="btn btn-sm btn-primary" onClick={() => setAddFormOpen(true)}>
                + Añadir primer video
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="media-grid">
            {filteredVideos.map((video) => {
              const scene = buildSceneFromYouTube(video);
              const thumbUrl = video.thumbnailUrl || buildYouTubeThumbnailUrl(video.videoId);
              const thumbFailed = !!failedThumbIds[video.videoId];
              const isEditing = editingVideoId === video.videoId;

              return (
                <div
                  key={video.videoId}
                  className="media-card"
                  draggable
                  onDragStart={(e) => startDragItem(e, { kind: 'youtube', video }, video.title)}
                  onDragEnd={endDragItem}
                >
                  <div
                    className="media-thumb"
                    onClick={() => onPrepareScene(scene)}
                    onDoubleClick={() => {
                      if (settings.doubleClickToProject) {
                        onPublishScene(scene);
                      }
                    }}
                    title="Clic: Previa · Doble clic: Proyectar · Arrastra a Programa o Lista musical"
                  >
                    {!thumbFailed ? (
                      <img
                        src={thumbUrl}
                        alt={video.title}
                        loading="lazy"
                        onError={() =>
                          setFailedThumbIds((prev) => ({ ...prev, [video.videoId]: true }))
                        }
                      />
                    ) : (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 3,
                          color: 'var(--accent-gold)',
                        }}
                      >
                        <span style={{ fontSize: 24 }}>▶</span>
                        <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                          {video.videoId}
                        </span>
                      </div>
                    )}
                    <span className="media-thumb-badge">YT</span>
                  </div>

                  <div className="media-card-body">
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleSaveRename(video.videoId);
                        }}
                        className="row"
                        style={{ gap: 4 }}
                      >
                        <input
                          className="input"
                          style={{ padding: '3px 6px', fontSize: 11.5, minWidth: 0 }}
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          autoFocus
                        />
                        <button type="submit" className="btn btn-xs btn-primary" title="Guardar">
                          ✓
                        </button>
                      </form>
                    ) : (
                      <div className="media-card-title" title={`${video.title} (${video.originalUrl})`}>
                        {video.title}
                      </div>
                    )}

                    <div className="media-card-actions">
                      <button
                        className="btn btn-xs btn-primary"
                        onClick={() => onPublishScene(scene)}
                        title="Proyectar en salidas seleccionadas"
                      >
                        ▶ Proyectar
                      </button>
                      {onPlaySoloAudio && (
                        <button
                          className="btn btn-xs"
                          onClick={() =>
                            onPlaySoloAudio({
                              mediaUrl: video.embedUrl,
                              title: `YouTube · ${video.title}`,
                            })
                          }
                          title="Reproducir solo el audio en el canal Solo Audio sin cambiar lo proyectado"
                        >
                          ♫ Solo audio
                        </button>
                      )}
                      <button
                        className="btn btn-xs"
                        onClick={() => onAddYouTubeToPlaylist(video)}
                        title="Agregar a Lista musical"
                      >
                        + Lista
                      </button>
                      {onAddYouTubeToProgram && (
                        <button
                          className="btn btn-xs"
                          onClick={() => onAddYouTubeToProgram(video)}
                          title="Agregar al Programa de culto"
                        >
                          + Prog
                        </button>
                      )}
                      <button
                        className="btn btn-xs btn-ghost"
                        onClick={() => setEmbedInspectVideo(video)}
                        title="Comprobar reproductor embebido"
                      >
                        👁
                      </button>
                      <button
                        className="btn btn-xs btn-ghost"
                        onClick={() => {
                          setEditingVideoId(video.videoId);
                          setEditingTitle(video.title);
                        }}
                        title="Renombrar video"
                      >
                        ✎
                      </button>
                      <button
                        className="btn btn-xs btn-ghost"
                        style={{ color: '#FCA5A5', marginLeft: 'auto' }}
                        disabled={busy}
                        onClick={() => void handleRemoveVideo(video)}
                        title="Quitar de biblioteca de YouTube"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="panel table-scroll-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 92 }}>Miniatura</th>
                  <th>Título / Enlace</th>
                  <th style={{ width: 280 }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredVideos.map((video) => {
                  const scene = buildSceneFromYouTube(video);
                  const thumbUrl = video.thumbnailUrl || buildYouTubeThumbnailUrl(video.videoId);
                  return (
                    <tr
                      key={video.videoId}
                      draggable
                      onDragStart={(e) => startDragItem(e, { kind: 'youtube', video }, video.title)}
                      onDragEnd={endDragItem}
                    >
                      <td>
                        <div
                          style={{
                            width: 76,
                            aspectRatio: '16 / 9',
                            borderRadius: 4,
                            overflow: 'hidden',
                            background: '#040D1C',
                            cursor: 'pointer',
                          }}
                          onClick={() => onPrepareScene(scene)}
                        >
                          <img
                            src={thumbUrl}
                            alt={video.title}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{video.title}</div>
                        <div className="muted mono" style={{ fontSize: 10.5 }}>
                          {video.originalUrl}
                        </div>
                      </td>
                      <td>
                        <div className="row" style={{ gap: 4 }}>
                          <button className="btn btn-xs" onClick={() => onPrepareScene(scene)}>
                            Previa
                          </button>
                          <button
                            className="btn btn-xs btn-primary"
                            onClick={() => onPublishScene(scene)}
                          >
                            ▶
                          </button>
                          {onPlaySoloAudio && (
                            <button
                              className="btn btn-xs"
                              onClick={() =>
                                onPlaySoloAudio({
                                  mediaUrl: video.embedUrl,
                                  title: `YouTube · ${video.title}`,
                                })
                              }
                              title="Solo audio (sin cambiar proyección)"
                            >
                              ♫ Solo audio
                            </button>
                          )}
                          <button
                            className="btn btn-xs"
                            onClick={() => onAddYouTubeToPlaylist(video)}
                          >
                            + Lista
                          </button>
                          {onAddYouTubeToProgram && (
                            <button
                              className="btn btn-xs"
                              onClick={() => onAddYouTubeToProgram(video)}
                            >
                              + Prog
                            </button>
                          )}
                          <button
                            className="btn btn-xs btn-ghost"
                            style={{ color: '#FCA5A5' }}
                            disabled={busy}
                            onClick={() => void handleRemoveVideo(video)}
                            title="Quitar de biblioteca"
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
          </div>
        )}
      </div>
    </div>
  );
};
