// =============================================================================
// JA PROYECCIONES LAB — Módulo Multimedia General (Sticky Search + Folder Filter)
// Múltiples carpetas desplegables, filtro rápido por carpeta estilo FreeShow,
// filtros excluyentes (Todos/Videos/Imágenes/Audio), Tarjetas/Lista y favoritos
// =============================================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Asset, HymnalMediaItem, MinistryId, ScenePayload, Settings } from '../../shared/types';
import { findMinistryById, getVisibleMinistries, normalizeMinistryId } from '../../shared/ministries';
import { buildAssetMediaUrl, buildSceneFromAsset } from '../sceneBuilder';
import { endDragItem, startDragItem } from '../dragPayload';
import { ContextMenu, type ContextMenuItem } from '../components/ContextMenu';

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
  onUpdateSettings?: (patch: Partial<Settings>) => Promise<void>;
  onOpenMinistryManager?: () => void;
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
  onUpdateSettings,
  onOpenMinistryManager,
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
  const [ministryFilter, setMinistryFilter] = useState<MinistryId | 'all'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [foldersOpen, setFoldersOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'recent'>('name');
  const [busy, setBusy] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; asset: Asset } | null>(null);
  const [assignModalAsset, setAssignModalAsset] = useState<Asset | null>(null);

  const visibleMinistries = useMemo(
    () => getVisibleMinistries(settings.customMinistries),
    [settings.customMinistries]
  );

  const openAssetContextMenu = (e: React.MouseEvent, asset: Asset) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, asset });
  };

  const buildContextMenuItems = (asset: Asset): ContextMenuItem[] => {
    const mediaUrl = buildAssetMediaUrl(asset.id);
    const scene = buildSceneFromAsset(asset, settings.defaultAspectFit);
    const isVisual = asset.mediaType === 'image' || asset.mediaType === 'video';
    const isIdleBg = settings.defaultIdleBackgroundAssetId === asset.id;
    const isLogo = settings.defaultLogoAssetId === asset.id;
    const isAlsoInFondos = asset.tags.includes('fondo');

    const items: ContextMenuItem[] = [
      {
        id: 'preview',
        icon: '👁',
        label: 'Preparar en Vista Previa',
        onClick: () => onPrepareScene(scene),
      },
      {
        id: 'publish',
        icon: '▶',
        label: 'Proyectar ahora',
        onClick: () => onPublishScene(scene),
      },
      {
        id: 'assign-ministry',
        icon: '🏛',
        label: `Asignar a ministerio (${findMinistryById(asset.ministry, settings.customMinistries).shortName || 'Culto'})...`,
        dividerBefore: true,
        onClick: () => setAssignModalAsset(asset),
      },
    ];

    if (isVisual && onUpdateSettings) {
      items.push({
        id: 'idle-bg',
        icon: isIdleBg ? '✓' : '🖼',
        label: isIdleBg
          ? 'Quitar como Fondo de reposo'
          : asset.mediaType === 'video'
          ? 'Usar video como Fondo de reposo (bucle)'
          : 'Usar como Fondo de reposo (fin de video)',
        active: isIdleBg,
        dividerBefore: true,
        onClick: () => {
          void (async () => {
            if (isIdleBg) {
              await onUpdateSettings({ defaultIdleBackgroundAssetId: null });
              onNotify('Fondo de reposo desactivado.');
            } else {
              await onUpdateSettings({
                defaultIdleBackgroundAssetId: asset.id,
                hymnEndBehavior: 'idle-background',
              });
              onNotify(
                `«${asset.displayName}» asignado como fondo de reposo${
                  asset.mediaType === 'video' ? ' animado en bucle' : ''
                }.`
              );
            }
          })();
        },
      });

      items.push({
        id: 'logo',
        icon: isLogo ? '✓' : '✦',
        label: isLogo
          ? 'Quitar como Logo de salida'
          : asset.mediaType === 'video'
          ? 'Usar como Logo animado de salida'
          : 'Usar como Logo de salida',
        active: isLogo,
        onClick: () => {
          void (async () => {
            if (isLogo) {
              await onUpdateSettings({ defaultLogoAssetId: null });
              onNotify('Logo personalizado restaurado.');
            } else {
              await onUpdateSettings({ defaultLogoAssetId: asset.id });
              onNotify(
                `«${asset.displayName}» asignado como Logo${
                  asset.mediaType === 'video' ? ' animado' : ''
                } de salida.`
              );
            }
          })();
        },
      });

      if (!isAlsoInFondos) {
        items.push({
          id: 'tag-fondo',
          icon: '🎨',
          label: 'Guardar también en Fondos y Logos',
          onClick: () => {
            void (async () => {
              await window.jaProyecciones.updateAsset(asset.id, {
                tags: Array.from(new Set([...asset.tags, 'fondo'])),
              });
              await onRefreshAssets();
              onNotify(`«${asset.displayName}» ahora también aparece en Fondos y Logos.`);
            })();
          },
        });
      }
    }

    if (asset.mediaType === 'audio' || asset.mediaType === 'video') {
      items.push(
        {
          id: 'solo-audio',
          icon: '♫',
          label: 'Reproducir en Solo audio',
          dividerBefore: true,
          onClick: () => onPlaySoloAudio({ assetId: asset.id, mediaUrl, title: asset.displayName }),
        },
        {
          id: 'playlist',
          icon: '➕',
          label: 'Agregar a Lista musical',
          onClick: () => onAddAssetToPlaylist(asset, asset.mediaType === 'audio'),
        }
      );
    }

    if (onAddAssetToProgram) {
      items.push({
        id: 'program',
        icon: '📋',
        label: 'Agregar al Programa de culto',
        dividerBefore: asset.mediaType === 'image',
        onClick: () => onAddAssetToProgram(asset),
      });
    }

    items.push(
      {
        id: 'fav',
        icon: '★',
        label: asset.favorite ? 'Quitar de favoritos' : 'Marcar como favorito',
        active: Boolean(asset.favorite),
        dividerBefore: true,
        onClick: () => void toggleFavorite(asset),
      },
      {
        id: 'reveal',
        icon: '📂',
        label: 'Mostrar archivo en carpeta',
        onClick: () => void window.jaProyecciones.revealAssetInFolder(asset.id),
      }
    );

    if (asset.source !== 'catalog-22') {
      items.push({
        id: 'remove',
        icon: '🗑',
        label: 'Quitar de la biblioteca',
        danger: true,
        onClick: () => {
          void (async () => {
            if (onUpdateSettings) {
              const patch: Partial<Settings> = {};
              if (settings.defaultLogoAssetId === asset.id) patch.defaultLogoAssetId = null;
              if (settings.defaultIdleBackgroundAssetId === asset.id) {
                patch.defaultIdleBackgroundAssetId = null;
              }
              if (Object.keys(patch).length > 0) await onUpdateSettings(patch);
            }
            await window.jaProyecciones.deleteAsset(asset.id);
            await onRefreshAssets();
            onNotify(`«${asset.displayName}» quitado de Multimedia (no borra el archivo del disco).`);
          })();
        },
      });
    }

    return items;
  };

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
      if (ministryFilter !== 'all') {
        if (normalizeMinistryId(a.ministry) !== normalizeMinistryId(ministryFilter)) return false;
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
  }, [mediaAssets, filter, onlyFavorites, folderFilter, ministryFilter, search, sortBy]);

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
    if (
      !window.confirm(
        `¿Desvincular la carpeta multimedia «${folder}»?\n(Tus archivos en el disco permanecerán intactos.)`
      )
    ) {
      return;
    }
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
      const added = await window.jaProyecciones.importMediaFiles({
        mode,
        category: 'videos',
        ministry: ministryFilter === 'all' ? 'general' : ministryFilter,
      });
      if (added.length > 0) {
        await onRefreshAssets();
        const minSuffix =
          ministryFilter !== 'all'
            ? ` en ${findMinistryById(ministryFilter, settings.customMinistries).name}`
            : '';
        onNotify(`${added.length} archivo(s) ${mode === 'copy' ? 'copiados' : 'vinculados'}${minSuffix}.`);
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
            <select
              className="select"
              style={{ padding: '4px 7px', fontSize: 11.5, maxWidth: 185 }}
              value={ministryFilter}
              onChange={(e) => setMinistryFilter(e.target.value as MinistryId | 'all')}
              title="Filtrar archivos por ministerio o sección personalizada"
            >
              <option value="all">🏛 Todos los ministerios</option>
              {visibleMinistries.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.icon} {m.name}
                </option>
              ))}
            </select>
            {onOpenMinistryManager && (
              <button
                className="btn btn-xs"
                onClick={onOpenMinistryManager}
                title="Crear o administrar ministerios y secciones (MM, MIA, Esc. Sabática, etc.)"
              >
                + Sección
              </button>
            )}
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
              const isIdleBg = settings.defaultIdleBackgroundAssetId === asset.id;
              const isLogo = settings.defaultLogoAssetId === asset.id;
              return (
                <div
                  key={asset.id}
                  className={`media-card ${isIdleBg || isLogo ? 'selected' : ''}`}
                  draggable
                  onDragStart={(e) => startDragItem(e, { kind: 'asset', assetId: asset.id }, asset.displayName)}
                  onDragEnd={endDragItem}
                  onContextMenu={(e) => openAssetContextMenu(e, asset)}
                >
                  <div
                    className="media-thumb"
                    onClick={() => onPrepareScene(scene)}
                    onDoubleClick={() => {
                      if (settings.doubleClickToProject) onPublishScene(scene);
                    }}
                    title="Clic: Vista Previa · Clic derecho: Fondo, Logo y más opciones"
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
                    {isIdleBg && (
                      <span
                        className="media-thumb-badge"
                        style={{
                          top: 26,
                          background: 'rgba(16, 185, 129, 0.92)',
                          color: '#032216',
                        }}
                      >
                        Fondo reposo
                      </span>
                    )}
                    {isLogo && (
                      <span
                        className="media-thumb-badge"
                        style={{
                          top: isIdleBg ? 48 : 26,
                          background: 'rgba(255, 209, 0, 0.92)',
                          color: '#061224',
                        }}
                      >
                        Logo activo
                      </span>
                    )}
                    <div
                      style={{
                        position: 'absolute',
                        top: 4,
                        right: 4,
                        display: 'flex',
                        gap: 3,
                      }}
                    >
                      <button
                        className="btn btn-xs"
                        style={{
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
                      <button
                        className="btn btn-xs"
                        style={{
                          background: 'rgba(6,18,36,0.82)',
                          color: '#CBDFF5',
                          padding: '2px 5px',
                        }}
                        onClick={(e) => openAssetContextMenu(e, asset)}
                        title="Más opciones (clic derecho): Fondo de reposo, Logo animado, etc."
                      >
                        ⋮
                      </button>
                    </div>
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
                      onContextMenu={(e) => openAssetContextMenu(e, asset)}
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

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          title={contextMenu.asset.displayName}
          items={buildContextMenuItems(contextMenu.asset)}
          onClose={() => setContextMenu(null)}
        />
      )}

      {assignModalAsset && (
        <div
          className="cmdk-backdrop"
          style={{ alignItems: 'center', padding: 16 }}
          onClick={() => setAssignModalAsset(null)}
        >
          <div
            className="panel col"
            style={{ width: '100%', maxWidth: 440, gap: 10, padding: 14 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="between">
              <strong style={{ fontSize: 13 }}>🏛 Asignar a ministerio / sección</strong>
              <button className="btn btn-xs" onClick={() => setAssignModalAsset(null)}>
                ✕
              </button>
            </div>
            <div className="muted" style={{ fontSize: 11.5 }}>
              Archivo: <strong>{assignModalAsset.displayName}</strong>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, maxHeight: 300, overflowY: 'auto' }}>
              {visibleMinistries.map((m) => {
                const isCurrent = normalizeMinistryId(assignModalAsset.ministry) === m.id;
                return (
                  <button
                    key={m.id}
                    className={`btn btn-sm ${isCurrent ? 'btn-active-toggle' : ''}`}
                    style={{ justifyContent: 'flex-start', borderLeft: `3px solid ${m.color}` }}
                    onClick={async () => {
                      await window.jaProyecciones.updateAsset(assignModalAsset.id, { ministry: m.id });
                      await onRefreshAssets();
                      setAssignModalAsset(null);
                      onNotify(`«${assignModalAsset.displayName}» asignado a ${m.icon} ${m.name}.`);
                    }}
                  >
                    <span>{m.icon}</span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {m.shortName || m.name}
                    </span>
                  </button>
                );
              })}
            </div>
            {onOpenMinistryManager && (
              <button
                className="btn btn-xs btn-ghost"
                onClick={() => {
                  setAssignModalAsset(null);
                  onOpenMinistryManager();
                }}
              >
                + Crear nuevo ministerio o sección...
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
