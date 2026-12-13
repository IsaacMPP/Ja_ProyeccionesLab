// =============================================================================
// JA PROYECCIONES LAB — Módulo Himnario y Cantos Juveniles (Sección 6)
// 2 colecciones independientes, múltiples carpetas, selección directa de archivos,
// diagnóstico transparente de 0 archivos (T12), paginación 613+ fluido (T11)
// =============================================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  FolderScanDiagnostic,
  HymnalCollectionId,
  HymnalMediaItem,
  ScenePayload,
  Settings,
  Song,
} from '../../shared/types';
import { buildHymnalMediaUrl, buildSceneFromHymnalItem, buildSceneFromSongSection } from '../sceneBuilder';
import { endDragItem, startDragItem } from '../dragPayload';

interface Props {
  settings: Settings;
  hymnalItems: HymnalMediaItem[];
  songs: Song[];
  diagnostics: FolderScanDiagnostic[];
  onRefreshHymnal: () => Promise<void>;
  onSaveSong: (song: Song) => Promise<void>;
  onDeleteSong: (id: string) => Promise<void>;
  onPrepareScene: (scene: ScenePayload) => void;
  onPublishScene: (scene: ScenePayload) => void;
  onPlaySoloAudio: (opts: { mediaUrl: string; title: string }) => void;
  onAddHymnalToPlaylist: (item: HymnalMediaItem, audioOnly?: boolean) => void;
  onAddHymnalToProgram?: (item: HymnalMediaItem) => void;
  onNotify: (msg: string) => void;
}

const PAGE_SIZE = 24;

/**
 * Lazy-mounted video thumbnail that only opens a Chromium video decoder while the card
 * is near the visible viewport — preventing GPU compositor freezes and freeing decoders
 * instantly when switching between Himnario and Cantos JA.
 */
const TRANSCODED_VIDEO_EXT_RE = /\.(avi|mkv|wmv|mpeg|mpg|flv|vob)$/i;

const LazyVideoThumb: React.FC<{ src: string; usePoster?: boolean }> = ({ src, usePoster = false }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setVisible(entry.isIntersecting);
        }
      },
      { rootMargin: '180px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [src]);

  return (
    <div
      ref={hostRef}
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #06152B 0%, #0C2344 100%)',
      }}
    >
      {visible ? (
        usePoster ? (
          <img
            src={`${src}?poster=1`}
            alt=""
            loading="lazy"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <video src={src} preload="metadata" muted playsInline />
        )
      ) : (
        <span style={{ fontSize: 22, color: 'rgba(255, 209, 0, 0.45)' }}>▶</span>
      )}
    </div>
  );
};

function normalizePathKey(p: string): string {
  return p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}

function buildItemPathKey(item: HymnalMediaItem): string {
  const root = normalizePathKey(item.rootPath);
  const rel = normalizePathKey(item.relativePath);
  return `${root}/${rel}`;
}

export const HimnarioView: React.FC<Props> = ({
  settings,
  hymnalItems,
  songs,
  diagnostics,
  onRefreshHymnal,
  onSaveSong,
  onDeleteSong,
  onPrepareScene,
  onPublishScene,
  onPlaySoloAudio,
  onAddHymnalToPlaylist,
  onAddHymnalToProgram,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<HymnalCollectionId | 'letras'>('himnario');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [foldersPanelOpen, setFoldersPanelOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // Manual songs editor state
  const [selectedSongId, setSelectedSongId] = useState<string | null>(songs[0]?.id ?? null);
  const [newSongTitle, setNewSongTitle] = useState('');
  const [newSongLyrics, setNewSongLyrics] = useState('');

  const scrollAreaRef = useRef<HTMLDivElement | null>(null);

  const collectionId: HymnalCollectionId =
    activeTab === 'cantos-juveniles' ? 'cantos-juveniles' : 'himnario';

  const currentRoots =
    collectionId === 'himnario' ? settings.hymnalRoots : settings.cantosRoots;

  // Strict separation: Hymns from Himnario roots or Himnario collection never appear under Cantos JA
  const himnarioItems = useMemo(
    () => hymnalItems.filter((it) => it.collectionId === 'himnario'),
    [hymnalItems]
  );

  const cantosItems = useMemo(() => {
    const hymnalPathSet = new Set(himnarioItems.map(buildItemPathKey));
    const hymnalRootNorms = settings.hymnalRoots.map(normalizePathKey);
    return hymnalItems.filter((it) => {
      if (it.collectionId !== 'cantos-juveniles') return false;
      const key = buildItemPathKey(it);
      if (hymnalPathSet.has(key)) return false;
      for (const hr of hymnalRootNorms) {
        if (hr && (key === hr || key.startsWith(`${hr}/`))) return false;
      }
      return true;
    });
  }, [hymnalItems, himnarioItems, settings.hymnalRoots]);

  const collectionItems = collectionId === 'himnario' ? himnarioItems : cantosItems;

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = 0;
    }
  }, [activeTab, page]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return collectionItems;
    return collectionItems.filter(
      (it) =>
        it.title.toLowerCase().includes(q) ||
        it.fileName.toLowerCase().includes(q) ||
        (it.numberLabel && it.numberLabel.toLowerCase().includes(q)) ||
        (it.number !== null && String(it.number) === q)
    );
  }, [collectionItems, search]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const collectionDiagnostics = useMemo(
    () => diagnostics.filter((d) => d.collectionId === collectionId),
    [diagnostics, collectionId]
  );

  const handleAddFolder = async () => {
    setBusy(true);
    try {
      const res = await window.jaProyecciones.addHymnalFolder(collectionId);
      await onRefreshHymnal();
      if (res.items.length === 0 && res.diagnostics.length > 0) {
        setShowDiagnostics(true);
        onNotify(
          `Carpeta vinculada, pero se detectaron 0 archivos compatibles. Revisa el Panel de Diagnóstico.`
        );
      } else if (res.roots.length > 0) {
        onNotify(
          `${collectionId === 'himnario' ? 'Himnario Adventista' : 'Cantos Juveniles'}: ${res.items.length} elemento(s) indexado(s).`
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveFolder = async (folderPath: string) => {
    if (
      !window.confirm(
        `¿Desvincular la carpeta «${folderPath}»?\n(Tus archivos en el disco no serán borrados.)`
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await window.jaProyecciones.removeHymnalFolder(collectionId, folderPath);
      await onRefreshHymnal();
      onNotify('Carpeta desvinculada (los archivos en tu disco no se modificaron).');
    } finally {
      setBusy(false);
    }
  };

  const handleRescan = async () => {
    setBusy(true);
    try {
      const res = await window.jaProyecciones.rescanHymnalCollection(collectionId);
      await onRefreshHymnal();
      onNotify(`Reescaneo listo: ${res.items.length} elemento(s) encontrados.`);
    } finally {
      setBusy(false);
    }
  };

  const handlePickDirectFiles = async () => {
    setBusy(true);
    try {
      const added = await window.jaProyecciones.pickDirectHymnalFiles(collectionId);
      await onRefreshHymnal();
      if (added.length > 0) {
        onNotify(`${added.length} archivo(s) agregados directamente a la colección.`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveItem = async (item: HymnalMediaItem) => {
    setBusy(true);
    try {
      await window.jaProyecciones.removeHymnalItem(item.collectionId, item.id);
      await onRefreshHymnal();
      onNotify(`«${item.title}» quitado de la lista (el archivo en tu disco no se borró).`);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateManualSong = async () => {
    if (!newSongTitle.trim() || !newSongLyrics.trim()) return;
    const rawBlocks = newSongLyrics.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
    const song: Song = {
      id: `song-${Date.now()}`,
      title: newSongTitle.trim(),
      category: collectionId === 'himnario' ? 'himnario' : 'juvenil',
      tags: [],
      sections: rawBlocks.map((lines, idx) => ({
        id: `sec-${idx}`,
        label: idx === 0 ? 'Estrofa 1' : `Sección ${idx + 1}`,
        lines,
      })),
      assetIds: [],
      updatedAt: new Date().toISOString(),
    };
    await onSaveSong(song);
    setSelectedSongId(song.id);
    setNewSongTitle('');
    setNewSongLyrics('');
    onNotify(`Letra «${song.title}» guardada.`);
  };

  const selectedSong = songs.find((s) => s.id === selectedSongId) ?? null;
  const showFoldersDrawer = foldersPanelOpen || currentRoots.length === 0;

  return (
    <div className="module-shell">
      {/* FIXED STICKY BAR — NEVER DISAPPEARS WHILE SCROLLING */}
      <div className="module-sticky-bar">
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="segmented">
            <button
              className={`segmented-btn ${activeTab === 'himnario' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('himnario');
                setPage(1);
              }}
            >
              Himnario ({himnarioItems.length})
            </button>
            <button
              className={`segmented-btn ${activeTab === 'cantos-juveniles' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('cantos-juveniles');
                setPage(1);
              }}
            >
              Cantos JA ({cantosItems.length})
            </button>
            <button
              className={`segmented-btn ${activeTab === 'letras' ? 'active' : ''}`}
              onClick={() => setActiveTab('letras')}
            >
              Letras ({songs.length})
            </button>
          </div>

          {activeTab !== 'letras' && (
            <div className="row-wrap" style={{ gap: 5 }}>
              <button
                className={`btn btn-xs ${foldersPanelOpen ? 'btn-active-toggle' : ''}`}
                onClick={() => setFoldersPanelOpen((v) => !v)}
                title="Mostrar u ocultar carpetas vinculadas (y quitar carpetas)"
              >
                📁 Carpetas ({currentRoots.length}) {showFoldersDrawer ? '▾' : '▸'}
              </button>
              <button className="btn btn-xs btn-primary" disabled={busy} onClick={() => void handleAddFolder()}>
                + Carpeta
              </button>
              <button className="btn btn-xs btn-live" disabled={busy} onClick={() => void handlePickDirectFiles()}>
                {collectionId === 'himnario' ? '+ Himnos' : '+ Cantos'}
              </button>
              <button className="btn btn-xs" disabled={busy} onClick={() => void handleRescan()}>
                ↻
              </button>
              <button
                className={`btn btn-xs ${showDiagnostics ? 'btn-active-toggle' : ''}`}
                onClick={() => setShowDiagnostics((v) => !v)}
              >
                Diag. ({collectionDiagnostics.length})
              </button>
            </div>
          )}
        </div>

        {/* Fixed Search + Quick Pagination + Grid/List Toggle */}
        {activeTab !== 'letras' && (
          <div className="between" style={{ gap: 8, flexWrap: 'wrap' }}>
            <div className="search-input-wrap" style={{ flex: 1, minWidth: 180 }}>
              <span className="search-input-icon">🔍</span>
              <input
                className="input search-input-field"
                placeholder="Buscar por número (001, 412) o título... (Clic: Previa · Doble clic: Proyectar)"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
              {search && (
                <button
                  className="search-clear-btn"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  title="Limpiar búsqueda"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="row-wrap" style={{ gap: 6 }}>
              <span className="badge">{filteredItems.length} elem.</span>
              {totalPages > 1 && (
                <div className="row" style={{ gap: 3 }}>
                  <button
                    className="btn btn-xs"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    ←
                  </button>
                  <span className="mono" style={{ fontSize: 11, padding: '0 3px' }}>
                    {safePage}/{totalPages}
                  </span>
                  <button
                    className="btn btn-xs"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    →
                  </button>
                </div>
              )}
              <div className="segmented" style={{ padding: 1 }}>
                <button
                  className={`segmented-btn ${viewMode === 'grid' ? 'active' : ''}`}
                  style={{ padding: '3px 8px', fontSize: 11 }}
                  onClick={() => setViewMode('grid')}
                >
                  ⊞
                </button>
                <button
                  className={`segmented-btn ${viewMode === 'list' ? 'active' : ''}`}
                  style={{ padding: '3px 8px', fontSize: 11 }}
                  onClick={() => setViewMode('list')}
                >
                  ☰
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Collapsible Folders Bar */}
        {activeTab !== 'letras' && showFoldersDrawer && (
          <div className="collapsible-inline-drawer">
            {currentRoots.length === 0 ? (
              <div className="between" style={{ flexWrap: 'wrap', gap: 6 }}>
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Sin carpetas en{' '}
                  <strong>{collectionId === 'himnario' ? 'Himnario Adventista' : 'Cantos Juveniles'}</strong>.
                  Vincula tu carpeta con MP4/WebM/MP3 o elige archivos directos.
                </span>
                <button className="btn btn-xs" disabled={busy} onClick={() => void handlePickDirectFiles()}>
                  + Seleccionar archivos
                </button>
              </div>
            ) : (
              <div className="between" style={{ flexWrap: 'wrap', gap: 6 }}>
                <div className="row-wrap" style={{ gap: 5 }}>
                  {currentRoots.map((root) => (
                    <span key={root} className="badge" style={{ padding: '3px 7px', gap: 5 }}>
                      <span className="mono" style={{ fontSize: 10.5 }}>{root}</span>
                      <button
                        className="btn btn-xs btn-ghost"
                        style={{ padding: '0 3px', color: '#FCA5A5' }}
                        onClick={() => void handleRemoveFolder(root)}
                        title="Desvincular carpeta (no borra archivos del disco)"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
                <button className="btn btn-xs" disabled={busy} onClick={() => void handlePickDirectFiles()}>
                  + Archivos directos
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* SCROLLABLE CONTENT AREA ONLY — keyed by activeTab to unmount video decoders cleanly */}
      <div className="module-scroll-area" ref={scrollAreaRef} key={`${activeTab}-${viewMode}-${safePage}`}>

      {/* Diagnostic Panel (T12) */}
      {activeTab !== 'letras' && showDiagnostics && (
        <div className="panel col" style={{ borderColor: 'var(--accent-gold)' }}>
          <div className="between">
            <strong>Diagnóstico de Escaneo de Carpetas</strong>
            <button className="btn btn-xs" onClick={() => setShowDiagnostics(false)}>
              Ocultar
            </button>
          </div>
          {collectionDiagnostics.length === 0 ? (
            <div className="muted">Aún no se ha escaneado ninguna carpeta en esta colección.</div>
          ) : (
            collectionDiagnostics.map((d, i) => (
              <div key={`${d.chosenPath}-${i}`} className="notice-banner col" style={{ gap: 4 }}>
                <div>
                  <strong>Ruta elegida:</strong> <span className="mono">{d.chosenPath}</span>
                </div>
                <div>
                  <strong>Ruta resuelta:</strong> <span className="mono">{d.resolvedPath}</span>
                </div>
                <div className="row-wrap" style={{ gap: 10 }}>
                  <span>Entradas leídas: <strong>{d.entriesCount}</strong></span>
                  <span>Subcarpetas: <strong>{d.subfoldersCount}</strong></span>
                  <span>Compatibles: <strong style={{ color: 'var(--accent-live)' }}>{d.compatibleCount}</strong></span>
                  <span>Incompatibles: <strong style={{ color: '#FCD34D' }}>{d.incompatibleCount}</strong></span>
                </div>
                <div>
                  <strong>Extensiones detectadas:</strong>{' '}
                  {Object.keys(d.extensions).length === 0
                    ? 'Ninguna'
                    : Object.entries(d.extensions)
                        .map(([ext, cnt]) => `${ext}: ${cnt}`)
                        .join(' · ')}
                </div>
                {d.sampleNames.length > 0 && (
                  <div className="muted" style={{ fontSize: 11 }}>
                    Muestra: {d.sampleNames.slice(0, 6).join(', ')}
                  </div>
                )}
                {d.errors.length > 0 && (
                  <div style={{ color: '#FCA5A5', fontSize: 11.5 }}>
                    Errores: {d.errors.join(' | ')}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Collection Media Grid/List */}
      {activeTab !== 'letras' ? (
        <>
          {pageItems.length === 0 ? (
            <div className="panel" style={{ textAlign: 'center', padding: 24 }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>
                {collectionItems.length === 0
                  ? 'Sin elementos en esta colección'
                  : 'Ningún himno o canto coincide con la búsqueda'}
              </div>
              <p className="muted" style={{ margin: '0 0 12px', fontSize: 12 }}>
                Si vinculaste una carpeta y aparecieron 0 elementos, abre «Diagnóstico» para ver extensiones, permisos o subcarpetas, o usa «+ Seleccionar archivos».
              </p>
              <button className="btn btn-sm btn-primary" onClick={() => setShowDiagnostics(true)}>
                Ver diagnóstico de escaneo
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="media-grid">
              {pageItems.map((item) => {
                const mediaUrl = buildHymnalMediaUrl(item.id);
                const scene = buildSceneFromHymnalItem(item, settings.defaultAspectFit);
                return (
                  <div
                    key={item.id}
                    className="media-card"
                    draggable
                    onDragStart={(e) => startDragItem(e, { kind: 'hymnal', hymnalItemId: item.id }, item.title)}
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
                      title="Clic para preparar en Vista Previa"
                    >
                      {item.mediaType === 'video' ? (
                        <LazyVideoThumb
                          src={mediaUrl}
                          usePoster={TRANSCODED_VIDEO_EXT_RE.test(item.extension || item.fileName)}
                        />
                      ) : (
                        <div style={{ fontSize: 28, color: 'var(--accent-gold)', zIndex: 1 }}>♪</div>
                      )}
                      {item.numberLabel && (
                        <span className="media-thumb-badge">{item.numberLabel}</span>
                      )}
                      {!item.playbackCompatible && (
                        <span
                          className="badge badge-warn"
                          style={{ position: 'absolute', bottom: 4, right: 4 }}
                        >
                          Revisar códec
                        </span>
                      )}
                    </div>
                    <div className="media-card-body">
                      <div className="media-card-title" title={item.fileName}>
                        {item.title}
                      </div>
                      <div className="media-card-actions">
                        <button
                          className="btn btn-xs btn-primary"
                          onClick={() => onPublishScene(scene)}
                          title="Proyectar en salidas seleccionadas"
                        >
                          ▶ Proyectar
                        </button>
                        <button
                          className="btn btn-xs"
                          onClick={() =>
                            onPlaySoloAudio({
                              mediaUrl,
                              title: item.numberLabel ? `${item.numberLabel} · ${item.title}` : item.title,
                            })
                          }
                          title="Reproducir solo el audio sin quitar la visual actual"
                        >
                          Solo audio
                        </button>
                        <button
                          className="btn btn-xs"
                          onClick={() => onAddHymnalToPlaylist(item, false)}
                          title="Agregar a Lista musical"
                        >
                          + Lista
                        </button>
                        {onAddHymnalToProgram && (
                          <button
                            className="btn btn-xs"
                            onClick={() => onAddHymnalToProgram(item)}
                            title="Agregar al Programa de culto"
                          >
                            + Prog
                          </button>
                        )}
                        {collectionId === 'cantos-juveniles' && (
                          <button
                            className="btn btn-xs btn-ghost"
                            style={{ color: '#FCA5A5', marginLeft: 'auto' }}
                            disabled={busy}
                            onClick={() => void handleRemoveItem(item)}
                            title="Quitar de Cantos JA (no borra el archivo de tu disco)"
                          >
                            ✕
                          </button>
                        )}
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
                    <th style={{ width: 64 }}>Núm.</th>
                    <th>Título / Archivo</th>
                    <th style={{ width: 80 }}>Tipo</th>
                    <th style={{ width: 250 }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((item) => {
                    const mediaUrl = buildHymnalMediaUrl(item.id);
                    const scene = buildSceneFromHymnalItem(item, settings.defaultAspectFit);
                    return (
                      <tr
                        key={item.id}
                        draggable
                        onDragStart={(e) => startDragItem(e, { kind: 'hymnal', hymnalItemId: item.id }, item.title)}
                        onDragEnd={endDragItem}
                      >
                        <td className="mono" style={{ color: 'var(--accent-gold)', fontWeight: 700 }}>
                          {item.numberLabel ?? '—'}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{item.title}</div>
                          <div className="muted" style={{ fontSize: 10.5 }}>{item.relativePath}</div>
                        </td>
                        <td>
                          <span className="badge">{item.extension.replace('.', '').toUpperCase()}</span>
                        </td>
                        <td>
                          <div className="row" style={{ gap: 4 }}>
                            <button className="btn btn-xs" onClick={() => onPrepareScene(scene)}>
                              Previa
                            </button>
                            <button className="btn btn-xs btn-primary" onClick={() => onPublishScene(scene)}>
                              ▶
                            </button>
                            <button
                              className="btn btn-xs"
                              onClick={() => onPlaySoloAudio({ mediaUrl, title: item.title })}
                            >
                              Solo audio
                            </button>
                            <button
                              className="btn btn-xs"
                              onClick={() => onAddHymnalToPlaylist(item, false)}
                            >
                              + Lista
                            </button>
                            {collectionId === 'cantos-juveniles' && (
                              <button
                                className="btn btn-xs btn-ghost"
                                style={{ color: '#FCA5A5' }}
                                disabled={busy}
                                onClick={() => void handleRemoveItem(item)}
                                title="Quitar de Cantos JA (no borra el archivo de tu disco)"
                              >
                                ✕
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination bar */}
          {totalPages > 1 && (
            <div className="between panel" style={{ padding: '7px 10px' }}>
              <button
                className="btn btn-xs"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ← Anterior
              </button>
              <span style={{ fontSize: 12 }}>
                Página <strong>{safePage}</strong> de <strong>{totalPages}</strong> ({filteredItems.length} elementos)
              </span>
              <button
                className="btn btn-xs"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Siguiente →
              </button>
            </div>
          )}
        </>
      ) : (
        /* Authorized Manual Song Lyrics Tab */
        <div className="split-pane">
          <div className="panel col">
            <strong>Letras guardadas</strong>
            {songs.length === 0 ? (
              <div className="muted" style={{ fontSize: 12 }}>
                Sin letras guardadas. Agrega una letra autorizada a la derecha.
              </div>
            ) : (
              songs.map((s) => (
                <div
                  key={s.id}
                  className={`queue-cue-row ${selectedSongId === s.id ? 'is-selected' : ''}`}
                  onClick={() => setSelectedSongId(s.id)}
                >
                  <span style={{ fontWeight: 600 }}>{s.title}</span>
                  <button
                    className="btn btn-xs btn-danger"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onDeleteSong(s.id);
                    }}
                  >
                    ✕
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="col">
            {selectedSong && (
              <div className="panel col">
                <strong>{selectedSong.title}</strong>
                {selectedSong.sections.map((sec, idx) => {
                  const scene = buildSceneFromSongSection(selectedSong, idx);
                  return (
                    <div key={sec.id} className="queue-cue-row" style={{ alignItems: 'flex-start' }}>
                      <div style={{ flex: 1 }} onClick={() => onPrepareScene(scene)}>
                        <div style={{ fontSize: 11, color: 'var(--accent-gold)', fontWeight: 700 }}>
                          {sec.label}
                        </div>
                        <div style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{sec.lines}</div>
                      </div>
                      <button className="btn btn-xs btn-primary" onClick={() => onPublishScene(scene)}>
                        ▶
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="panel col">
              <strong>Nueva letra autorizada</strong>
              <input
                className="input"
                placeholder="Título del himno o canto"
                value={newSongTitle}
                onChange={(e) => setNewSongTitle(e.target.value)}
              />
              <textarea
                className="textarea"
                rows={5}
                placeholder="Separa estrofas o coros con una línea en blanco..."
                value={newSongLyrics}
                onChange={(e) => setNewSongLyrics(e.target.value)}
              />
              <button
                className="btn btn-sm btn-primary"
                disabled={!newSongTitle.trim() || !newSongLyrics.trim()}
                onClick={() => void handleCreateManualSong()}
              >
                Guardar letra
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
