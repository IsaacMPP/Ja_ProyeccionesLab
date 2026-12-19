// =============================================================================
// JA PROYECCIONES LAB — Unified Focused View for Pinned Ministries
// Displays ALL local resources (videos, images, audio, logos) AND text templates
// belonging to a pinned church ministry (MM, MIA, Esc. Sabática, custom, etc.)
// =============================================================================

import React, { useMemo, useState } from 'react';
import type {
  Asset,
  ManualTextSlideData,
  MinistrySection,
  ScenePayload,
  Settings,
} from '../../shared/types';
import { normalizeMinistryId } from '../../shared/ministries';
import { DEFAULT_BIBLE_STYLE, normalizeSearchText } from '../../shared/utils';
import {
  buildAssetMediaUrl,
  buildSceneFromAsset,
  buildSceneFromManualText,
} from '../sceneBuilder';
import { endDragItem, startDragItem } from '../dragPayload';
import { VideoPosterThumb } from '../components/VideoPosterThumb';

interface Props {
  ministry: MinistrySection;
  settings: Settings;
  assets: Asset[];
  customTemplates: ManualTextSlideData[];
  onRefreshAssets: () => Promise<void>;
  onSaveCustomTemplate: (tpl: ManualTextSlideData) => Promise<ManualTextSlideData>;
  onOpenMinistryManager: () => void;
  onUnpinMinistry: (ministry: MinistrySection) => Promise<void>;
  onOpenPlantillasForMinistry: (ministryId: string) => void;
  onPrepareScene: (scene: ScenePayload) => void;
  onPublishScene: (scene: ScenePayload) => void;
  onPlaySoloAudio: (opts: { assetId: string; mediaUrl: string; title: string }) => void;
  onAddAssetToProgram: (asset: Asset) => void;
  onAddAssetToPlaylist: (asset: Asset, audioOnly?: boolean) => void;
  onAddTemplateToProgram: (tpl: ManualTextSlideData) => void;
  onNotify: (msg: string) => void;
}

type SubFilter = 'all' | 'video' | 'image' | 'audio' | 'templates';

export const MinistryWorkspaceView: React.FC<Props> = ({
  ministry,
  settings,
  assets,
  customTemplates,
  onRefreshAssets,
  onSaveCustomTemplate,
  onOpenMinistryManager,
  onUnpinMinistry,
  onOpenPlantillasForMinistry,
  onPrepareScene,
  onPublishScene,
  onPlaySoloAudio,
  onAddAssetToProgram,
  onAddAssetToPlaylist,
  onAddTemplateToProgram,
  onNotify,
}) => {
  const [subFilter, setSubFilter] = useState<SubFilter>('all');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [busy, setBusy] = useState(false);

  const normId = normalizeMinistryId(ministry.id);

  const ministryAssets = useMemo(() => {
    const q = normalizeSearchText(search);
    return assets.filter((a) => {
      if (a.status !== 'available') return false;
      if (normalizeMinistryId(a.ministry) !== normId) return false;
      if (q && !normalizeSearchText(`${a.displayName} ${a.tags.join(' ')}`).includes(q)) return false;
      return true;
    });
  }, [assets, normId, search]);

  const ministryTemplates = useMemo(() => {
    const q = normalizeSearchText(search);
    return customTemplates.filter((t) => {
      if (t.hidden) return false;
      if (normalizeMinistryId(t.ministry) !== normId) return false;
      if (q && !normalizeSearchText(`${t.title} ${t.subtitle ?? ''} ${t.body}`).includes(q)) return false;
      return true;
    });
  }, [customTemplates, normId, search]);

  const counts = useMemo(
    () => ({
      video: ministryAssets.filter((a) => a.mediaType === 'video').length,
      image: ministryAssets.filter((a) => a.mediaType === 'image').length,
      audio: ministryAssets.filter((a) => a.mediaType === 'audio').length,
      templates: ministryTemplates.length,
      all: ministryAssets.length + ministryTemplates.length,
    }),
    [ministryAssets, ministryTemplates]
  );

  const visibleAssets = useMemo(() => {
    if (subFilter === 'templates') return [];
    if (subFilter === 'all') return ministryAssets;
    return ministryAssets.filter((a) => a.mediaType === subFilter);
  }, [ministryAssets, subFilter]);

  const visibleTemplates = useMemo(() => {
    if (subFilter !== 'all' && subFilter !== 'templates') return [];
    return ministryTemplates;
  }, [ministryTemplates, subFilter]);

  const handleImportForMinistry = async () => {
    setBusy(true);
    try {
      const added = await window.jaProyecciones.importMediaFiles({
        mode: 'link',
        category: 'videos',
        ministry: ministry.id,
      });
      if (added.length > 0) {
        await onRefreshAssets();
        onNotify(`${added.length} archivo(s) agregado(s) a «${ministry.name}».`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleQuickNewTemplate = async () => {
    const fresh: ManualTextSlideData = {
      id: `tpl-${Date.now()}`,
      kind: 'template',
      ministry: ministry.id,
      accentColor: ministry.color,
      title: `${ministry.name}`,
      subtitle: 'Iglesia Adventista del Séptimo Día',
      body: 'Escribe aquí el tema, anuncio o mensaje para proyectar...',
      sourcePages: [],
      style: {
        ...DEFAULT_BIBLE_STYLE,
        id: `tpl-style-${Date.now()}`,
        name: `Estilo ${ministry.shortName || ministry.name}`,
        fontSize: 3.1,
        plateOpacity: 0.45,
        textShadow: true,
      },
    };
    await onSaveCustomTemplate(fresh);
    onPrepareScene(buildSceneFromManualText(fresh, { id: fresh.id }));
    onNotify(`Plantilla creada en «${ministry.name}». Puedes editarla en Plantillas.`);
  };

  const handleRemoveFromMinistry = async (asset: Asset) => {
    await window.jaProyecciones.updateAsset(asset.id, { ministry: 'general' });
    await onRefreshAssets();
    onNotify(`«${asset.displayName}» movido a Culto / General.`);
  };

  return (
    <div className="module-shell">
      <div
        className="module-sticky-bar"
        style={{ borderLeft: `4px solid ${ministry.color}` }}
      >
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="row" style={{ gap: 8 }}>
            <span style={{ fontSize: 18 }}>{ministry.icon}</span>
            <div>
              <strong style={{ fontSize: 13.5 }}>{ministry.name}</strong>
              <span className="badge" style={{ marginLeft: 8 }}>
                {counts.all} elementos
              </span>
            </div>
          </div>

          <div className="row-wrap" style={{ gap: 5 }}>
            <button
              className="btn btn-xs btn-primary"
              disabled={busy}
              onClick={() => void handleImportForMinistry()}
              title="Vincular videos, imágenes o audios descargados a este ministerio (100% offline)"
            >
              + Agregar archivos
            </button>
            <button
              className="btn btn-xs"
              onClick={() => void handleQuickNewTemplate()}
              title="Crear una nueva plantilla de texto asignada a este ministerio"
            >
              + Nueva plantilla
            </button>
            <button
              className="btn btn-xs"
              onClick={() => onOpenPlantillasForMinistry(ministry.id)}
              title="Abrir editor de Plantillas filtrado en este ministerio"
            >
              🎨 Editar plantillas
            </button>
            <button className="btn btn-xs" onClick={onOpenMinistryManager} title="Gestionar ministerios">
              ⚙
            </button>
            <button
              className="btn btn-xs btn-ghost"
              onClick={() => void onUnpinMinistry(ministry)}
              title="Quitar este acceso directo de la barra lateral (no borra archivos)"
            >
              Desfijar
            </button>
          </div>
        </div>

        <div className="between" style={{ flexWrap: 'wrap', gap: 6 }}>
          <div className="segmented">
            <button
              className={`segmented-btn ${subFilter === 'all' ? 'active' : ''}`}
              onClick={() => setSubFilter('all')}
            >
              Todos ({counts.all})
            </button>
            <button
              className={`segmented-btn ${subFilter === 'video' ? 'active' : ''}`}
              onClick={() => setSubFilter('video')}
            >
              🎬 Videos ({counts.video})
            </button>
            <button
              className={`segmented-btn ${subFilter === 'image' ? 'active' : ''}`}
              onClick={() => setSubFilter('image')}
            >
              🖼 Imágenes ({counts.image})
            </button>
            <button
              className={`segmented-btn ${subFilter === 'audio' ? 'active' : ''}`}
              onClick={() => setSubFilter('audio')}
            >
              🔊 Audio ({counts.audio})
            </button>
            <button
              className={`segmented-btn ${subFilter === 'templates' ? 'active' : ''}`}
              onClick={() => setSubFilter('templates')}
            >
              🎨 Plantillas ({counts.templates})
            </button>
          </div>

          <div className="row" style={{ gap: 6, flex: 1, minWidth: 160, justifyContent: 'flex-end' }}>
            <div className="search-input-wrap" style={{ flex: 1, maxWidth: 280 }}>
              <span className="search-input-icon">🔍</span>
              <input
                className="input search-input-field"
                placeholder={`Buscar en ${ministry.shortName || ministry.name}...`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button className="search-clear-btn" onClick={() => setSearch('')} title="Limpiar">
                  ✕
                </button>
              )}
            </div>
            <div className="segmented" style={{ padding: 1 }}>
              <button
                className={`segmented-btn ${viewMode === 'grid' ? 'active' : ''}`}
                onClick={() => setViewMode('grid')}
                title="Cuadrícula"
              >
                ⊞
              </button>
              <button
                className={`segmented-btn ${viewMode === 'list' ? 'active' : ''}`}
                onClick={() => setViewMode('list')}
                title="Lista"
              >
                ☰
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="module-scroll-area col" style={{ gap: 12 }}>
        {visibleAssets.length === 0 && visibleTemplates.length === 0 ? (
          <div className="panel col" style={{ alignItems: 'center', textAlign: 'center', padding: 28, gap: 10 }}>
            <div style={{ fontSize: 34 }}>{ministry.icon}</div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>
              Aún no hay recursos asignados a «{ministry.name}»
            </div>
            <p className="muted" style={{ margin: 0, maxWidth: 460, fontSize: 12 }}>
              Agrega tus videos, imágenes, audios o logos descargados aquí, o haz clic derecho en cualquier archivo de{' '}
              <strong>Multimedia</strong> → <em>Asignar a ministerio</em>.
            </p>
            <div className="row" style={{ gap: 8, marginTop: 4 }}>
              <button className="btn btn-sm btn-primary" onClick={() => void handleImportForMinistry()}>
                + Agregar archivos locales
              </button>
              <button className="btn btn-sm" onClick={() => void handleQuickNewTemplate()}>
                + Crear plantilla de {ministry.shortName || ministry.name}
              </button>
            </div>
          </div>
        ) : (
          <>
            {visibleAssets.length > 0 && (
              <div className={viewMode === 'grid' ? 'media-grid' : 'col'} style={{ gap: 8 }}>
                {visibleAssets.map((asset) => {
                  const mediaUrl = buildAssetMediaUrl(asset.id);
                  const scene = buildSceneFromAsset(asset, settings.defaultAspectFit);
                  const isPlayableAudio = asset.mediaType === 'audio' || asset.mediaType === 'video';

                  if (viewMode === 'list') {
                    return (
                      <div
                        key={asset.id}
                        className="panel between"
                        style={{ padding: '7px 10px', gap: 8 }}
                        draggable
                        onDragStart={(e) =>
                          startDragItem(e, { kind: 'asset', assetId: asset.id }, asset.displayName)
                        }
                        onDragEnd={endDragItem}
                        onClick={() => onPrepareScene(scene)}
                      >
                        <div className="row" style={{ gap: 8, minWidth: 0, flex: 1 }}>
                          <span className="badge">{asset.mediaType.toUpperCase()}</span>
                          <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {asset.displayName}
                          </span>
                        </div>
                        <div className="row" style={{ gap: 4 }}>
                          <button
                            className="btn btn-xs btn-primary"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPublishScene(scene);
                            }}
                          >
                            ▶ Proyectar
                          </button>
                          {isPlayableAudio && (
                            <button
                              className="btn btn-xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPlaySoloAudio({ assetId: asset.id, mediaUrl, title: asset.displayName });
                              }}
                            >
                              ♫
                            </button>
                          )}
                          <button
                            className="btn btn-xs"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAddAssetToProgram(asset);
                            }}
                          >
                            + Prog
                          </button>
                          {isPlayableAudio && (
                            <button
                              className="btn btn-xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                onAddAssetToPlaylist(asset);
                              }}
                            >
                              + Lista
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={asset.id}
                      className="media-card"
                      draggable
                      onDragStart={(e) =>
                        startDragItem(e, { kind: 'asset', assetId: asset.id }, asset.displayName)
                      }
                      onDragEnd={endDragItem}
                    >
                      <div
                        className="media-thumb"
                        onClick={() => onPrepareScene(scene)}
                        onDoubleClick={() => {
                          if (settings.doubleClickToProject) onPublishScene(scene);
                        }}
                        title="Clic: Vista Previa · Doble clic: Proyectar"
                      >
                        {asset.mediaType === 'image' ? (
                          <img src={mediaUrl} alt={asset.displayName} loading="lazy" />
                        ) : asset.mediaType === 'video' ? (
                          <VideoPosterThumb src={mediaUrl} alt={asset.displayName} />
                        ) : (
                          <div style={{ fontSize: 28 }}>🔊</div>
                        )}
                        <span className="media-thumb-badge">{asset.mediaType.toUpperCase()}</span>
                      </div>
                      <div className="media-card-body">
                        <div className="media-card-title" title={asset.displayName}>
                          {asset.displayName}
                        </div>
                        <div className="media-card-actions">
                          <button
                            className="btn btn-xs btn-primary"
                            onClick={() => onPublishScene(scene)}
                          >
                            ▶ Proyectar
                          </button>
                          {isPlayableAudio && (
                            <button
                              className="btn btn-xs"
                              onClick={() =>
                                onPlaySoloAudio({ assetId: asset.id, mediaUrl, title: asset.displayName })
                              }
                              title="Solo audio"
                            >
                              ♫
                            </button>
                          )}
                          <button
                            className="btn btn-xs"
                            onClick={() => onAddAssetToProgram(asset)}
                          >
                            + Prog
                          </button>
                          {isPlayableAudio && (
                            <button
                              className="btn btn-xs"
                              onClick={() => onAddAssetToPlaylist(asset)}
                            >
                              + Lista
                            </button>
                          )}
                          {ministry.id !== 'general' && (
                            <button
                              className="btn btn-xs btn-ghost"
                              style={{ marginLeft: 'auto', color: 'var(--text-muted)' }}
                              onClick={() => void handleRemoveFromMinistry(asset)}
                              title="Quitar de este ministerio (pasa a General)"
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

            {visibleTemplates.length > 0 && (
              <div className="col" style={{ gap: 8 }}>
                <div className="between">
                  <strong style={{ fontSize: 12, color: 'var(--accent-gold)' }}>
                    🎨 Plantillas de {ministry.name} ({visibleTemplates.length})
                  </strong>
                  <button
                    className="btn btn-xs btn-ghost"
                    onClick={() => onOpenPlantillasForMinistry(ministry.id)}
                  >
                    Editar en Plantillas →
                  </button>
                </div>
                <div className="media-grid">
                  {visibleTemplates.map((tpl) => {
                    const tplWithAccent: ManualTextSlideData = {
                      ...tpl,
                      accentColor: tpl.accentColor ?? ministry.color,
                    };
                    const scene = buildSceneFromManualText(tplWithAccent, { id: tpl.id });
                    return (
                      <div
                        key={tpl.id ?? tpl.title}
                        className="media-card"
                        style={{ borderTop: `3px solid ${ministry.color}` }}
                        onClick={() => onPrepareScene(scene)}
                      >
                        <div className="media-card-body" style={{ padding: 10 }}>
                          <div className="media-card-title">{tpl.title}</div>
                          <div
                            className="muted"
                            style={{
                              fontSize: 11,
                              marginTop: 4,
                              display: '-webkit-box',
                              WebkitLineClamp: 3,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                              whiteSpace: 'pre-line',
                            }}
                          >
                            {tpl.body}
                          </div>
                          <div className="media-card-actions" style={{ marginTop: 8 }}>
                            <button
                              className="btn btn-xs btn-primary"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPublishScene(scene);
                              }}
                            >
                              ▶ Proyectar
                            </button>
                            <button
                              className="btn btn-xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                onAddTemplateToProgram(tplWithAccent);
                              }}
                            >
                              + Prog
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
