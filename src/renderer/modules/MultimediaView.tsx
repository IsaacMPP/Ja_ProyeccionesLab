// =============================================================================
// JA PROYECCIONES LAB — Módulo Multimedia General (Sticky Search + Folder Filter)
// Múltiples carpetas desplegables, filtro rápido por carpeta estilo FreeShow,
// filtros excluyentes (Todos/Videos/Imágenes/Audio), Tarjetas/Lista y favoritos
// =============================================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Asset, HymnalMediaItem, ScenePayload, Settings } from '../../shared/types';
import { buildAssetMediaUrl, buildSceneFromAsset } from '../sceneBuilder';
import { endDragItem, startDragItem } from '../dragPayload';

const EXCLUDED_FROM_MULTIMEDIA_CATEGORIES = new Set<Asset['category']>([
  'aventureros',
  'conquistadores',
  'guias-mayores',
  'ja-lj',
  'honores-mexico',
  'honores-biblia',
  'musica-ceremonial',
  'himnos',
  'fondos',
  'logos-clases',
  'aspirantes',
]);

function normalizePathCmp(p?: string): string {
  return (p ?? '').replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase();
}

interface Props {
  settings: Settings;
  assets: Asset[];
  hymnalItems: HymnalMediaItem[];
  onRefreshAssets: () => Promise<void>;
  onPrepareScene: (scene: ScenePayload) => void;
  onPublishScene: (scene: ScenePayload) => void;
  onPlaySoloAudio: (opts: { assetId: string; mediaUrl: string; title: string }) => void;
  onAddAssetToPlaylist: (asset: Asset, audioOnly?: boolean) => void;
  onAddAssetToProgram?: (asset: Asset) => void;
  onNotify: (msg: string) => void;
}

type FilterType = 'all' | 'video' | 'image' | 'audio';

const TRANSCODED_VIDEO_PATH_RE = /\.(avi|mkv|wmv|mpeg|mpg|flv|vob)$/i;

function isTranscodedVideoAsset(asset: Asset): boolean {
  const p = asset.managedPath || asset.externalPath || asset.relativePath || '';
  return TRANSCODED_VIDEO_PATH_RE.test(p);
}

/**
 * Lazy-mounted video thumbnail that only allocates a Chromium video decoder while visible
 * and frees it when scrolled out of view — prevents slow video loading on older laptops/USB drives!
 */
const LazyMediaVideoThumb: React.FC<{ src: string; alt: string; usePoster: boolean }> = ({
  src,
  alt,
  usePoster,
}) => {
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
        if (entry) setVisible(entry.isIntersecting);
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
            alt={alt}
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

function getFolderLabel(p: string): string {
  const clean = p.replace(/[\\/]+$/, '');
  const parts = clean.split(/[\\/]/);
  return parts[parts.length - 1] || p;
}

export const MultimediaView: React.FC<Props> = ({
  settings,
  assets,
  hymnalItems,
  onRefreshAssets,
  onPrepareScene,
  onPublishScene,
  onPlaySoloAudio,
  onAddAssetToPlaylist,
  onAddAssetToProgram,
  onNotify,
}) => {
  const [filter, setFilter] = useState<FilterType>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [foldersOpen, setFoldersOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'recent'>('name');
  const [busy, setBusy] = useState(false);

  // Build strict exclusion sets so NOTHING from Clubes e Ideales or Himnario/Cantos
  // ever duplicates inside Multimedia (neither video, image, nor audio!)
  const excludedPathsAndNames = useMemo(() => {
    const roots = [
      ...settings.hymnalRoots,
      ...settings.cantosRoots,
      ...settings.backgroundsRoots,
    ]
      .map(normalizePathCmp)
      .filter(Boolean);

    const hymnalFilePaths = new Set<string>();
    const hymnalFileNames = new Set<string>();
    for (const h of hymnalItems) {
      const full = normalizePathCmp(`${h.rootPath}\\${h.relativePath}`);
      if (full) hymnalFilePaths.add(full);
      if (h.fileName) hymnalFileNames.add(h.fileName.toLowerCase());
    }

    const clubFilePaths = new Set<string>();
    const clubNames = new Set<string>();
    for (const a of assets) {
      const isClub =
        a.source === 'catalog-22' ||
        a.source === 'catalog-pending' ||
        EXCLUDED_FROM_MULTIMEDIA_CATEGORIES.has(a.category);
      if (!isClub) continue;
      if (a.externalPath) clubFilePaths.add(normalizePathCmp(a.externalPath));
      if (a.managedPath) clubFilePaths.add(normalizePathCmp(a.managedPath));
      if (a.relativePath) {
        clubFilePaths.add(normalizePathCmp(a.relativePath));
        const base = a.relativePath.split(/[\\/]/).pop()?.toLowerCase();
        if (base) clubNames.add(base);
      }
    }

    return { roots, hymnalFilePaths, hymnalFileNames, clubFilePaths, clubNames };
  }, [assets, hymnalItems, settings.hymnalRoots, settings.cantosRoots, settings.backgroundsRoots]);

  const mediaAssets = useMemo(() => {
    return assets.filter((a) => {
      if (a.status !== 'available') return false;
      if (a.mediaType !== 'video' && a.mediaType !== 'image' && a.mediaType !== 'audio') return false;
      // 1. Exclude backgrounds, candidate photos, and Clubes e Ideales catalog/categories
      if (
        a.source === 'background' ||
        a.source === 'candidate-photo' ||
        a.source === 'catalog-22' ||
        a.source === 'catalog-pending'
      ) {
        return false;
      }
      if (EXCLUDED_FROM_MULTIMEDIA_CATEGORIES.has(a.category)) return false;

      // 2. Exclude anything located inside Himnario / Cantos / Fondos folders
      const extPath = normalizePathCmp(a.externalPath);
      const mgdPath = normalizePathCmp(a.managedPath);
      const rootPath = normalizePathCmp(a.rootPath);
      const relPath = normalizePathCmp(a.relativePath);
      const fullFromRoot = rootPath && relPath ? `${rootPath}\\${relPath}` : '';

      for (const r of excludedPathsAndNames.roots) {
        if (
          (extPath && (extPath === r || extPath.startsWith(`${r}\\`))) ||
          (rootPath && (rootPath === r || rootPath.startsWith(`${r}\\`))) ||
          (fullFromRoot && fullFromRoot.startsWith(`${r}\\`))
        ) {
          return false;
        }
      }

      // 3. Exclude any file already registered in Himnario/Cantos or Clubes e Ideales
      const baseFile = (a.relativePath || a.externalPath || a.managedPath || '')
        .split(/[\\/]/)
        .pop()
        ?.toLowerCase();
      if (
        (extPath && (excludedPathsAndNames.hymnalFilePaths.has(extPath) || excludedPathsAndNames.clubFilePaths.has(extPath))) ||
        (mgdPath && excludedPathsAndNames.clubFilePaths.has(mgdPath)) ||
        (fullFromRoot && excludedPathsAndNames.hymnalFilePaths.has(fullFromRoot)) ||
        (relPath && excludedPathsAndNames.clubFilePaths.has(relPath)) ||
        (baseFile && (excludedPathsAndNames.hymnalFileNames.has(baseFile) || excludedPathsAndNames.clubNames.has(baseFile)))
      ) {
        return false;
      }

      return true;
    });
  }, [assets, excludedPathsAndNames]);

  const counts = useMemo(
    () => ({
      all: mediaAssets.length,
      video: mediaAssets.filter((a) => a.mediaType === 'video').length,
      image: mediaAssets.filter((a) => a.mediaType === 'image').length,
      audio: mediaAssets.filter((a) => a.mediaType === 'audio').length,
    }),
    [mediaAssets]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = mediaAssets.filter((a) => {
      if (filter !== 'all' && a.mediaType !== filter) return false;
      if (onlyFavorites && !a.favorite) return false;
      if (folderFilter !== 'all') {
        const target = folderFilter.toLowerCase();
        const rp = (a.rootPath ?? '').toLowerCase();
        const ep = (a.externalPath ?? a.managedPath ?? '').toLowerCase();
        if (rp !== target && !ep.startsWith(target)) return false;
      }
      if (q) {
        const hay = `${a.displayName} ${a.relativePath ?? ''} ${a.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) =>
      sortBy === 'recent'
        ? (b.updatedAt || '').localeCompare(a.updatedAt || '')
        : a.displayName.localeCompare(b.displayName, 'es', { numeric: true })
    );
  }, [mediaAssets, filter, onlyFavorites, folderFilter, search, sortBy]);

  const handleAddFolder = async () => {
    setBusy(true);
    try {
      await window.jaProyecciones.addMultimediaFolder();
      await onRefreshAssets();
      onNotify('Carpeta multimedia vinculada y escaneada.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveFolder = async (folder: string) => {
    setBusy(true);
    try {
      await window.jaProyecciones.removeMultimediaFolder(folder);
      if (folderFilter === folder) setFolderFilter('all');
      await onRefreshAssets();
      onNotify('Carpeta desvinculada (los archivos en tu disco permanecen intactos).');
    } finally {
      setBusy(false);
    }
  };

  const handleImportFiles = async (mode: 'link' | 'copy') => {
    setBusy(true);
    try {
      const added = await window.jaProyecciones.importMediaFiles({ mode, category: 'videos' });
      if (added.length > 0) {
        await onRefreshAssets();
        onNotify(`${added.length} archivo(s) ${mode === 'copy' ? 'copiados' : 'vinculados'}.`);
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleFavorite = async (asset: Asset) => {
    await window.jaProyecciones.updateAsset(asset.id, { favorite: !asset.favorite });
    await onRefreshAssets();
  };

  const showFoldersDrawer = foldersOpen || settings.multimediaRoots.length === 0;

  return (
    <div className="module-shell">
      {/* FIXED STICKY HEADER & SEARCH BAR */}
      <div className="module-sticky-bar">
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="segmented">
            {([
              ['all', `Todos (${counts.all})`],
              ['video', `Videos (${counts.video})`],
              ['image', `Imágenes (${counts.image})`],
              ['audio', `Audio (${counts.audio})`],
            ] as [FilterType, string][]).map(([id, label]) => (
              <button
                key={id}
                className={`segmented-btn ${filter === id ? 'active' : ''}`}
                onClick={() => setFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="row-wrap" style={{ gap: 5 }}>
            <button
              className={`btn btn-xs ${foldersOpen ? 'btn-active-toggle' : ''}`}
              onClick={() => setFoldersOpen((v) => !v)}
              title="Desplegar u ocultar carpetas vinculadas"
            >
              📁 Carpetas ({settings.multimediaRoots.length}) {showFoldersDrawer ? '▾' : '▸'}
            </button>
            <button className="btn btn-xs btn-primary" disabled={busy} onClick={() => void handleAddFolder()}>
              + Carpeta
            </button>
            <button className="btn btn-xs" disabled={busy} onClick={() => void handleImportFiles('link')}>
              + Archivos
            </button>
            <button
              className="btn btn-xs"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await window.jaProyecciones.rescanMultimedia();
                await onRefreshAssets();
                setBusy(false);
                onNotify('Carpetas multimedia reescaneadas.');
              }}
            >
              ↻
            </button>
          </div>
        </div>

        {/* Fixed Search + Folder Dropdown + Favorites + Sort + Grid/List */}
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="search-input-wrap" style={{ flex: 1, minWidth: 180 }}>
            <span className="search-input-icon">🔍</span>
            <input
              className="input search-input-field"
              placeholder="Buscar video, imagen o audio... (Clic: Previa · Doble clic: Proyectar)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button className="search-clear-btn" onClick={() => setSearch('')} title="Limpiar búsqueda">
                ✕
              </button>
            )}
          </div>

          <div className="row-wrap" style={{ gap: 5 }}>
            {settings.multimediaRoots.length > 0 && (
              <select
                className="select"
                style={{ padding: '4px 7px', fontSize: 11.5, maxWidth: 180 }}
                value={folderFilter}
                onChange={(e) => setFolderFilter(e.target.value)}
                title="Filtrar por carpeta vinculada"
              >
                <option value="all">Todas las carpetas</option>
                {settings.multimediaRoots.map((root) => (
                  <option key={root} value={root}>
                    📁 {getFolderLabel(root)}
                  </option>
                ))}
              </select>
            )}
            <button
              className={`btn btn-xs ${onlyFavorites ? 'btn-active-toggle' : ''}`}
              onClick={() => setOnlyFavorites((v) => !v)}
            >
              ★ Fav
            </button>
            <select
              className="select"
              style={{ padding: '4px 7px', fontSize: 11.5 }}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'name' | 'recent')}
            >
              <option value="name">A–Z</option>
              <option value="recent">Recientes</option>
            </select>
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

        {/* Collapsible Folders Bar */}
        {showFoldersDrawer && settings.multimediaRoots.length > 0 && (
          <div className="collapsible-inline-drawer">
            <div className="row-wrap" style={{ gap: 5 }}>
              {settings.multimediaRoots.map((root) => (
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
          </div>
        )}
      </div>

      {/* SCROLLABLE MEDIA AREA ONLY */}
      <div className="module-scroll-area">
        {filtered.length === 0 ? (
          <div className="panel" style={{ textAlign: 'center', padding: 24 }}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Sin recursos multimedia para este filtro</div>
            <p className="muted" style={{ margin: 0, fontSize: 12 }}>
              Agrega una carpeta multimedia o vincula archivos locales (MP4, WebM, JPG, PNG, MP3, WAV).
            </p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="media-grid">
            {filtered.map((asset) => {
              const mediaUrl = buildAssetMediaUrl(asset.id);
              const scene = buildSceneFromAsset(asset, settings.defaultAspectFit);
              return (
                <div
                  key={asset.id}
                  className="media-card"
                  draggable
                  onDragStart={(e) => startDragItem(e, { kind: 'asset', assetId: asset.id }, asset.displayName)}
                  onDragEnd={endDragItem}
                >
                  <div
                    className="media-thumb"
                    onClick={() => onPrepareScene(scene)}
                    onDoubleClick={() => {
                      if (settings.doubleClickToProject) onPublishScene(scene);
                    }}
                    title="Clic: Vista Previa · Doble clic: Proyectar en vivo"
                  >
                    {asset.mediaType === 'image' ? (
                      <img src={mediaUrl} alt={asset.displayName} loading="lazy" />
                    ) : asset.mediaType === 'video' ? (
                      <LazyMediaVideoThumb
                        src={mediaUrl}
                        alt={asset.displayName}
                        usePoster={isTranscodedVideoAsset(asset)}
                      />
                    ) : (
                      <div style={{ fontSize: 28, color: 'var(--accent-gold)' }}>♫</div>
                    )}
                    <span className="media-thumb-badge">{asset.mediaType.toUpperCase()}</span>
                    <button
                      className="btn btn-xs"
                      style={{
                        position: 'absolute',
                        top: 4,
                        right: 4,
                        background: 'rgba(6,18,36,0.82)',
                        color: asset.favorite ? 'var(--accent-gold)' : 'var(--text-muted)',
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleFavorite(asset);
                      }}
                      title="Marcar favorito"
                    >
                      ★
                    </button>
                  </div>
                  <div className="media-card-body">
                    <div className="media-card-title" title={asset.displayName}>
                      {asset.displayName}
                    </div>
                    {asset.codecWarning && (
                      <div style={{ fontSize: 10.5, color: '#FCD34D' }}>{asset.codecWarning}</div>
                    )}
                    <div className="media-card-actions">
                      <button className="btn btn-xs btn-primary" onClick={() => onPublishScene(scene)}>
                        ▶ Proyectar
                      </button>
                      {(asset.mediaType === 'audio' || asset.mediaType === 'video') && (
                        <button
                          className="btn btn-xs"
                          onClick={() =>
                            onPlaySoloAudio({
                              assetId: asset.id,
                              mediaUrl,
                              title: asset.displayName,
                            })
                          }
                          title="Reproducir en canal Solo audio sin cambiar pantalla"
                        >
                          ♫
                        </button>
                      )}
                      {(asset.mediaType === 'audio' || asset.mediaType === 'video') && (
                        <button
                          className="btn btn-xs"
                          onClick={() => onAddAssetToPlaylist(asset, asset.mediaType === 'audio')}
                          title="Agregar a Lista musical"
                        >
                          + Lista
                        </button>
                      )}
                      {onAddAssetToProgram && (
                        <button
                          className="btn btn-xs"
                          onClick={() => onAddAssetToProgram(asset)}
                          title="Agregar al Programa"
                        >
                          + Prog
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
                  <th>Recurso</th>
                  <th style={{ width: 78 }}>Tipo</th>
                  <th style={{ width: 220 }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((asset) => {
                  const mediaUrl = buildAssetMediaUrl(asset.id);
                  const scene = buildSceneFromAsset(asset, settings.defaultAspectFit);
                  return (
                    <tr
                      key={asset.id}
                      draggable
                      onDragStart={(e) => startDragItem(e, { kind: 'asset', assetId: asset.id }, asset.displayName)}
                      onDragEnd={endDragItem}
                      onClick={() => onPrepareScene(scene)}
                      onDoubleClick={() => {
                        if (settings.doubleClickToProject) onPublishScene(scene);
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <td>
                        <div style={{ fontWeight: 600 }}>{asset.displayName}</div>
                        {asset.relativePath && (
                          <div className="muted" style={{ fontSize: 10.5 }}>{asset.relativePath}</div>
                        )}
                      </td>
                      <td>
                        <span className="badge">{asset.mediaType.toUpperCase()}</span>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="row" style={{ gap: 4 }}>
                          <button className="btn btn-xs btn-primary" onClick={() => onPublishScene(scene)}>
                            ▶ Proyectar
                          </button>
                          {(asset.mediaType === 'audio' || asset.mediaType === 'video') && (
                            <button
                              className="btn btn-xs"
                              onClick={() =>
                                onPlaySoloAudio({ assetId: asset.id, mediaUrl, title: asset.displayName })
                              }
                            >
                              ♫
                            </button>
                          )}
                          {onAddAssetToProgram && (
                            <button className="btn btn-xs" onClick={() => onAddAssetToProgram(asset)}>
                              + Prog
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
      </div>
    </div>
  );
};
