// =============================================================================
// JA PROYECCIONES LAB — Módulo Fondos y Logos Autorizados (Sticky Search Header)
// Preserva transparencia y relación de aspecto; 1 clic para Logo de salida
// =============================================================================

import React, { useMemo, useState } from 'react';
import type { Asset, ScenePayload, Settings } from '../../shared/types';
import { buildAssetMediaUrl, buildSceneFromAsset } from '../sceneBuilder';
import { endDragItem, startDragItem } from '../dragPayload';
import { ContextMenu, type ContextMenuItem } from '../components/ContextMenu';

interface Props {
  settings: Settings;
  assets: Asset[];
  onRefreshAssets: () => Promise<void>;
  onUpdateSettings: (patch: Partial<Settings>) => Promise<void>;
  onPrepareScene: (scene: ScenePayload) => void;
  onPublishScene: (scene: ScenePayload) => void;
  onNotify: (msg: string) => void;
}

export const FondosView: React.FC<Props> = ({
  settings,
  assets,
  onRefreshAssets,
  onUpdateSettings,
  onPrepareScene,
  onPublishScene,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'fondos' | 'logos'>('all');
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; asset: Asset } | null>(null);

  // Only visual images/videos (never audio like "Música previa") + visual deduplication of legacy copies
  const backgrounds = useMemo(() => {
    const raw = assets.filter(
      (a) =>
        a.status === 'available' &&
        (a.mediaType === 'image' || a.mediaType === 'video') &&
        (a.category === 'fondos' ||
          a.category === 'logos-clases' ||
          a.source === 'background' ||
          a.tags.includes('logo') ||
          a.tags.includes('fondo'))
    );
    const byKey = new Map<string, Asset>();
    for (const a of raw) {
      const dedupeKey = a.contentHash
        ? `sha:${a.contentHash}`
        : `sig:${a.displayName.trim().toLowerCase()}|${a.fileSize ?? 0}|${a.mediaType}`;
      const prev = byKey.get(dedupeKey);
      if (!prev) {
        byKey.set(dedupeKey, a);
      } else if (
        settings.defaultLogoAssetId === a.id ||
        settings.defaultIdleBackgroundAssetId === a.id
      ) {
        // Keep the active logo or idle background instance if duplicated in legacy DB
        byKey.set(dedupeKey, a);
      }
    }
    return Array.from(byKey.values());
  }, [assets, settings.defaultLogoAssetId, settings.defaultIdleBackgroundAssetId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return backgrounds.filter((a) => {
      const isLogo = a.category === 'logos-clases' || a.tags.includes('logo');
      if (kindFilter === 'logos' && !isLogo) return false;
      if (kindFilter === 'fondos' && isLogo) return false;
      if (q && !a.displayName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [backgrounds, kindFilter, search]);

  const handleImport = async (category: 'fondos' | 'logos-clases') => {
    const prevIds = new Set(assets.map((a) => a.id));
    const added = await window.jaProyecciones.importMediaFiles({
      mode: 'copy',
      category,
      source: 'background',
    });
    if (added.length > 0) {
      await onRefreshAssets();
      const brandNew = added.filter((a) => !prevIds.has(a.id));
      const reusedCount = added.length - brandNew.length;
      if (brandNew.length > 0 && reusedCount > 0) {
        onNotify(
          `${brandNew.length} nuevo(s) importado(s) y ${reusedCount} ya existente(s) reutilizado(s) sin duplicar.`
        );
      } else if (brandNew.length === 0) {
        onNotify(
          `«${added[0].displayName}» ya estaba cargado — se reutilizó sin crear duplicados.`
        );
      } else {
        onNotify(`${brandNew.length} ${category === 'fondos' ? 'fondo(s)' : 'logo(s)'} importado(s).`);
      }
    }
  };

  const handleRemoveBackground = async (asset: Asset) => {
    const patch: Partial<Settings> = {};
    if (settings.defaultLogoAssetId === asset.id) patch.defaultLogoAssetId = null;
    if (settings.defaultIdleBackgroundAssetId === asset.id) {
      patch.defaultIdleBackgroundAssetId = null;
    }
    if (Object.keys(patch).length > 0) {
      await onUpdateSettings(patch);
    }
    await window.jaProyecciones.deleteAsset(asset.id);
    await onRefreshAssets();
    onNotify(`«${asset.displayName}» quitado de Fondos y logos.`);
  };

  const buildContextMenuItems = (asset: Asset): ContextMenuItem[] => {
    const scene = buildSceneFromAsset(asset, 'contain');
    const isDefaultLogo = settings.defaultLogoAssetId === asset.id;
    const isIdleBg = settings.defaultIdleBackgroundAssetId === asset.id;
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
      },
      {
        id: 'logo',
        icon: isDefaultLogo ? '✓' : '✦',
        label: isDefaultLogo
          ? 'Quitar como Logo de salida'
          : asset.mediaType === 'video'
          ? 'Usar como Logo animado de salida'
          : 'Usar como Logo de salida',
        active: isDefaultLogo,
        onClick: () => {
          void (async () => {
            if (isDefaultLogo) {
              await onUpdateSettings({ defaultLogoAssetId: null });
              onNotify('Logo personalizado restaurado.');
            } else {
              await onUpdateSettings({ defaultLogoAssetId: asset.id });
              onNotify(
                `«${asset.displayName}» definido como Logo${
                  asset.mediaType === 'video' ? ' animado' : ''
                } oficial.`
              );
            }
          })();
        },
      },
      {
        id: 'reveal',
        icon: '📂',
        label: 'Mostrar archivo en carpeta',
        dividerBefore: true,
        onClick: () => void window.jaProyecciones.revealAssetInFolder(asset.id),
      },
    ];
    if (asset.source !== 'catalog-22') {
      items.push({
        id: 'remove',
        icon: '🗑',
        label: 'Quitar de Fondos y logos',
        danger: true,
        onClick: () => void handleRemoveBackground(asset),
      });
    }
    return items;
  };

  return (
    <div className="module-shell">
      <div className="module-sticky-bar">
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="segmented">
            <button
              className={`segmented-btn ${kindFilter === 'all' ? 'active' : ''}`}
              onClick={() => setKindFilter('all')}
            >
              Todos ({backgrounds.length})
            </button>
            <button
              className={`segmented-btn ${kindFilter === 'fondos' ? 'active' : ''}`}
              onClick={() => setKindFilter('fondos')}
            >
              Fondos
            </button>
            <button
              className={`segmented-btn ${kindFilter === 'logos' ? 'active' : ''}`}
              onClick={() => setKindFilter('logos')}
            >
              Logos
            </button>
          </div>
          <div className="row-wrap" style={{ gap: 6 }}>
            <button className="btn btn-xs btn-primary" onClick={() => void handleImport('fondos')}>
              + Importar fondo
            </button>
            <button className="btn btn-xs" onClick={() => void handleImport('logos-clases')}>
              + Importar logo
            </button>
          </div>
        </div>

        <div className="search-input-wrap">
          <span className="search-input-icon">🔍</span>
          <input
            className="input search-input-field"
            placeholder="Buscar fondo o logo por nombre..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button className="search-clear-btn" onClick={() => setSearch('')} title="Limpiar">
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="module-scroll-area">
        {filtered.length === 0 ? (
          <div className="panel" style={{ textAlign: 'center', padding: 24 }}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Sin fondos ni logos para este filtro</div>
            <p className="muted" style={{ margin: 0, fontSize: 12 }}>
              Escanea la carpeta ceremonial en Configuración o importa tus fondos y logos institucionales arriba.
            </p>
          </div>
        ) : (
          <div className="media-grid">
            {filtered.map((asset) => {
              const mediaUrl = buildAssetMediaUrl(asset.id);
              const isDefaultLogo = settings.defaultLogoAssetId === asset.id;
              const isIdleBg = settings.defaultIdleBackgroundAssetId === asset.id;
              const scene = buildSceneFromAsset(asset, 'contain');
              const buildContextMenuItems = (asset: Asset): ContextMenuItem[] => {
    const scene = buildSceneFromAsset(asset, 'contain');
    const isDefaultLogo = settings.defaultLogoAssetId === asset.id;
    const isIdleBg = settings.defaultIdleBackgroundAssetId === asset.id;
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
      },
      {
        id: 'logo',
        icon: isDefaultLogo ? '✓' : '✦',
        label: isDefaultLogo
          ? 'Quitar como Logo de salida'
          : asset.mediaType === 'video'
          ? 'Usar como Logo animado de salida'
          : 'Usar como Logo de salida',
        active: isDefaultLogo,
        onClick: () => {
          void (async () => {
            if (isDefaultLogo) {
              await onUpdateSettings({ defaultLogoAssetId: null });
              onNotify('Logo personalizado restaurado.');
            } else {
              await onUpdateSettings({ defaultLogoAssetId: asset.id });
              onNotify(
                `«${asset.displayName}» definido como Logo${
                  asset.mediaType === 'video' ? ' animado' : ''
                } oficial.`
              );
            }
          })();
        },
      },
      {
        id: 'reveal',
        icon: '📂',
        label: 'Mostrar archivo en carpeta',
        dividerBefore: true,
        onClick: () => void window.jaProyecciones.revealAssetInFolder(asset.id),
      },
    ];
    if (asset.source !== 'catalog-22') {
      items.push({
        id: 'remove',
        icon: '🗑',
        label: 'Quitar de Fondos y logos',
        danger: true,
        onClick: () => void handleRemoveBackground(asset),
      });
    }
    return items;
  };

  return (
                <div
                  key={asset.id}
                  className={`media-card ${isDefaultLogo || isIdleBg ? 'selected' : ''}`}
                  draggable
                  onDragStart={(e) => startDragItem(e, { kind: 'asset', assetId: asset.id }, asset.displayName)}
                  onDragEnd={endDragItem}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setContextMenu({ x: e.clientX, y: e.clientY, asset });
                  }}
                >
                  <div
                    className="media-thumb"
                    style={{
                      background:
                        'repeating-conic-gradient(#0E2540 0% 25%, #091A2E 0% 50%) 50% / 16px 16px',
                    }}
                    onClick={() => onPrepareScene(scene)}
                    onDoubleClick={() => {
                      if (settings.doubleClickToProject) onPublishScene(scene);
                    }}
                    title="Clic: Vista Previa · Doble clic: Proyectar"
                  >
                    {asset.mediaType === 'image' ? (
                      <img
                        src={mediaUrl}
                        alt={asset.displayName}
                        style={{ objectFit: 'contain', padding: 4 }}
                        loading="lazy"
                      />
                    ) : (
                      <video src={mediaUrl} preload="metadata" muted playsInline />
                    )}
                    {isDefaultLogo && <span className="media-thumb-badge">Logo activo</span>}
                    {isIdleBg && (
                      <span
                        className="media-thumb-badge"
                        style={{
                          top: isDefaultLogo ? 28 : 6,
                          background: 'rgba(16, 185, 129, 0.92)',
                          color: '#032216',
                        }}
                      >
                        Fondo reposo
                      </span>
                    )}
                  </div>
                  <div className="media-card-body">
                    <div className="media-card-title">{asset.displayName}</div>
                    <div className="media-card-actions">
                      <button
                        className="btn btn-xs btn-primary"
                        onClick={() => onPublishScene(scene)}
                      >
                        ▶ Proyectar
                      </button>
                      {(asset.mediaType === 'image' || asset.mediaType === 'video') && (
                        <>
                          <button
                            className={`btn btn-xs ${isIdleBg ? 'btn-live' : ''}`}
                            onClick={async () => {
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
                            }}
                            title="Mostrar esta imagen o video en bucle automáticamente cuando termine un video o no haya escena"
                          >
                            {isIdleBg ? '✓ Fondo reposo' : '🖼 Fondo reposo'}
                          </button>
                          <button
                            className={`btn btn-xs ${isDefaultLogo ? 'btn-active-toggle' : ''}`}
                            onClick={async () => {
                              await onUpdateSettings({ defaultLogoAssetId: asset.id });
                              onNotify(
                                `«${asset.displayName}» definido como Logo${
                                  asset.mediaType === 'video' ? ' animado' : ''
                                } por defecto.`
                              );
                            }}
                          >
                            {isDefaultLogo ? '✓ Logo' : 'Usar Logo'}
                          </button>
                        </>
                      )}
                      {asset.source !== 'catalog-22' && (
                        <button
                          className="btn btn-xs btn-ghost"
                          style={{ color: '#FCA5A5', marginLeft: 'auto' }}
                          onClick={() => void handleRemoveBackground(asset)}
                          title="Quitar de Fondos y logos"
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
    </div>
  );
};
