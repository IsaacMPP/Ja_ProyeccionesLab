// =============================================================================
// JA PROYECCIONES LAB — Módulo Plantillas (2 Pestañas Limpias)
// 1) Culto y Anuncios (Bienvenida, Anuncios, Sociedad JA, Oración + propias)
// 2) Textos de Ideales (UMSE) — Los 15 textos oficiales movidos aquí para no
//    duplicar imágenes en «Clubes e Ideales», con opción «📌 Enviar al club»,
//    editar texto/fondo/imagen, duplicar, quitar y restaurar.
// =============================================================================

import React, { useEffect, useMemo, useState } from 'react';
import type {
  Asset,
  BibleStyleConfig,
  ManualTextSlideData,
  MinistryId,
  ScenePayload,
  Settings,
} from '../../shared/types';
import { MANUAL_TEXTS, MINISTRY_LABELS } from '../../data/catalog';
import { findMinistryById, getVisibleMinistries, normalizeMinistryId } from '../../shared/ministries';
import { DEFAULT_BIBLE_STYLE, normalizeSearchText } from '../../shared/utils';
import { buildAssetMediaUrl, buildSceneFromManualText } from '../sceneBuilder';
import { endDragItem, startDragItem } from '../dragPayload';

interface Props {
  settings: Settings;
  assets: Asset[];
  customTemplates: ManualTextSlideData[];
  initialTab?: 'culto' | 'ideales-umse';
  initialMinistry?: MinistryId | 'all';
  onRefreshAssets: () => Promise<void>;
  onSaveCustomTemplate: (tpl: ManualTextSlideData) => Promise<ManualTextSlideData>;
  onDeleteCustomTemplate: (id: string) => Promise<void>;
  onOpenMinistryManager: () => void;
  onPrepareScene: (scene: ScenePayload) => void;
  onPublishScene: (scene: ScenePayload) => void;
  onAddTemplateToProgram?: (tpl: ManualTextSlideData) => void;
  onOpenManualPage: (page: number) => void;
  onNotify: (msg: string) => void;
}

const STARTER_TEMPLATES: (ManualTextSlideData & { id: string })[] = [
  {
    id: 'tpl-starter-bienvenida',
    kind: 'template',
    ministry: 'general',
    title: '¡Bienvenidos!',
    subtitle: 'Iglesia Adventista del Séptimo Día',
    body: 'Feliz Sábado.\nNos alegra adorar juntos a Dios hoy.',
    sourcePages: [],
    style: {
      ...DEFAULT_BIBLE_STYLE,
      id: 'tpl-style-bienvenida',
      name: 'Bienvenida JA',
      backgroundType: 'gradient',
      backgroundGradient: 'linear-gradient(135deg, #071A38 0%, #1B75BC 55%, #0B2547 100%)',
      referenceColor: '#FFD100',
      fontSize: 3.4,
      plateOpacity: 0.35,
      textShadow: true,
    },
  },
  {
    id: 'tpl-starter-anuncios',
    kind: 'template',
    ministry: 'general',
    title: 'Anuncios de la Iglesia',
    subtitle: 'Actividades de la semana',
    body: '• Miércoles 7:00 PM — Culto de Oración\n• Viernes 7:00 PM — Recepción de Sábado\n• Sábado 4:30 PM — Sociedad de Jóvenes',
    sourcePages: [],
    style: {
      ...DEFAULT_BIBLE_STYLE,
      id: 'tpl-style-anuncios',
      name: 'Anuncios',
      backgroundType: 'gradient',
      backgroundGradient: 'linear-gradient(155deg, #081A33 0%, #10325C 100%)',
      referenceColor: '#FFD100',
      textAlign: 'left',
      fontSize: 2.7,
      plateOpacity: 0.45,
      textShadow: true,
    },
  },
  {
    id: 'tpl-starter-ja',
    kind: 'template',
    ministry: 'ja',
    title: 'Sociedad de Jóvenes Adventistas',
    subtitle: 'El amor de Cristo me motiva',
    body: 'Tema del día:\n«Fieles hasta que Él venga»',
    sourcePages: [],
    style: {
      ...DEFAULT_BIBLE_STYLE,
      id: 'tpl-style-ja',
      name: 'Sociedad JA',
      backgroundType: 'gradient',
      backgroundGradient: 'linear-gradient(135deg, #061834 0%, #1B75BC 65%, #123666 100%)',
      referenceColor: '#FFD100',
      fontSize: 3.2,
      plateOpacity: 0.4,
      textShadow: true,
    },
  },
  {
    id: 'tpl-starter-oracion',
    kind: 'template',
    ministry: 'general',
    title: 'Momento de Oración',
    subtitle: '«Clama a mí, y yo te responderé» — Jeremías 33:3',
    body: 'Unamos nuestros corazones en oración.',
    sourcePages: [],
    style: {
      ...DEFAULT_BIBLE_STYLE,
      id: 'tpl-style-oracion',
      name: 'Oración',
      backgroundType: 'gradient',
      backgroundGradient: 'linear-gradient(160deg, #071326 0%, #142B4F 60%, #091930 100%)',
      referenceColor: '#FDE68A',
      fontSize: 3.1,
      plateOpacity: 0.3,
      textShadow: true,
    },
  },
];

export const PlantillasView: React.FC<Props> = ({
  settings,
  assets,
  customTemplates,
  initialTab = 'culto',
  initialMinistry = 'all',
  onRefreshAssets,
  onSaveCustomTemplate,
  onDeleteCustomTemplate,
  onOpenMinistryManager,
  onPrepareScene,
  onPublishScene,
  onAddTemplateToProgram,
  onOpenManualPage,
  onNotify,
}) => {
  const [sectionTab, setSectionTab] = useState<'culto' | 'ideales-umse'>(initialTab);
  const [categoryFilter, setCategoryFilter] = useState<MinistryId | 'all'>(initialMinistry);
  const [search, setSearch] = useState('');
  const [editingTpl, setEditingTpl] = useState<ManualTextSlideData | null>(null);
  const [editingIsBuiltIn, setEditingIsBuiltIn] = useState(false);

  const visibleMinistries = useMemo(
    () => getVisibleMinistries(settings.customMinistries),
    [settings.customMinistries]
  );

  useEffect(() => {
    setSectionTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setCategoryFilter(initialMinistry);
  }, [initialMinistry]);

  const backgroundImages = useMemo(
    () => assets.filter((a) => a.mediaType === 'image' && a.status === 'available'),
    [assets]
  );

  const customMap = useMemo(() => {
    const map = new Map<string, ManualTextSlideData>();
    for (const c of customTemplates) {
      if (c.id) map.set(c.id, c);
    }
    return map;
  }, [customTemplates]);

  // Tab 1: Culto & Anuncios templates
  const { cultoTemplates, hiddenCultoCount } = useMemo(() => {
    const seen = new Set<string>();
    let hiddenCount = 0;
    const list: (ManualTextSlideData & { id: string; isBuiltIn: boolean; isCustomized: boolean })[] = [];

    for (const st of STARTER_TEMPLATES) {
      seen.add(st.id);
      const saved = customMap.get(st.id);
      if (saved?.hidden) {
        hiddenCount++;
        continue;
      }
      if (saved) list.push({ ...saved, id: st.id, kind: 'template', isBuiltIn: true, isCustomized: true });
      else list.push({ ...st, isBuiltIn: true, isCustomized: false });
    }

    for (const c of customTemplates) {
      if (!c.id || seen.has(c.id)) continue;
      const isIdeal = c.kind === 'ideal' || c.id.startsWith('manual-base-') || c.id.startsWith('ideal-');
      if (isIdeal || c.hidden) continue;
      list.push({ ...c, id: c.id, kind: 'template', isBuiltIn: false, isCustomized: true });
    }

    const q = normalizeSearchText(search);
    const filtered = list.filter((t) => {
      if (categoryFilter !== 'all') {
        const m = t.ministry === 'lj' ? 'ja' : t.ministry ?? 'general';
        if (m !== categoryFilter) return false;
      }
      if (q && !normalizeSearchText(`${t.title} ${t.subtitle ?? ''} ${t.body}`).includes(q)) return false;
      return true;
    });

    return { cultoTemplates: filtered, hiddenCultoCount: hiddenCount };
  }, [customTemplates, customMap, categoryFilter, search]);

  // Tab 2: UMSE Club Ideal Text Templates (moved here from Clubes e Ideales to eliminate duplicates!)
  const { umseIdeals, hiddenUmseCount } = useMemo(() => {
    const seen = new Set<string>();
    let hiddenCount = 0;
    const list: (ManualTextSlideData & { id: string; isBuiltIn: boolean; isCustomized: boolean })[] = [];

    for (const [key, base] of Object.entries(MANUAL_TEXTS)) {
      const id = `manual-base-${key}`;
      seen.add(id);
      const saved = customMap.get(id);
      if (saved?.hidden) {
        hiddenCount++;
        continue;
      }
      if (saved) list.push({ ...saved, id, kind: 'ideal', isBuiltIn: true, isCustomized: true });
      else list.push({ ...base, id, kind: 'ideal', isBuiltIn: true, isCustomized: false });
    }

    for (const c of customTemplates) {
      if (!c.id || seen.has(c.id)) continue;
      const isIdeal = c.kind === 'ideal' || c.id.startsWith('ideal-');
      if (!isIdeal || c.hidden) continue;
      list.push({ ...c, id: c.id, kind: 'ideal', isBuiltIn: false, isCustomized: true });
    }

    const q = normalizeSearchText(search);
    const filtered = list.filter((t) => {
      if (categoryFilter !== 'all') {
        const m = t.ministry === 'lj' ? 'ja' : t.ministry ?? 'general';
        if (m !== categoryFilter) return false;
      }
      if (q && !normalizeSearchText(`${t.title} ${t.subtitle ?? ''} ${t.body}`).includes(q)) return false;
      return true;
    });

    return { umseIdeals: filtered, hiddenUmseCount: hiddenCount };
  }, [customTemplates, customMap, categoryFilter, search]);

  const activeList = sectionTab === 'culto' ? cultoTemplates : umseIdeals;
  const hiddenCount = sectionTab === 'culto' ? hiddenCultoCount : hiddenUmseCount;

  const openNewTemplate = () => {
    const isIdealTab = sectionTab === 'ideales-umse';
    const targetMinistryId = categoryFilter === 'all' ? 'general' : categoryFilter;
    const minObj = findMinistryById(targetMinistryId, settings.customMinistries);
    const fresh: ManualTextSlideData = {
      id: `${isIdealTab ? 'ideal' : 'tpl'}-${Date.now()}`,
      kind: isIdealTab ? 'ideal' : 'template',
      title: isIdealTab ? 'Nuevo texto de ideal' : `Nueva plantilla (${minObj.shortName || minObj.name})`,
      subtitle: '',
      body: isIdealTab
        ? 'Escribe aquí el Voto, Ley, Lema o Blanco...'
        : 'Escribe aquí el mensaje, anuncio o título para proyectar...',
      ministry: minObj.id,
      accentColor: minObj.color,
      sourcePages: [],
      pinnedToClub: false,
      style: {
        ...DEFAULT_BIBLE_STYLE,
        id: `tpl-style-${Date.now()}`,
        name: 'Estilo personalizado',
        fontSize: 3.1,
        plateOpacity: 0.45,
        textShadow: true,
      },
    };
    setEditingIsBuiltIn(false);
    setEditingTpl(fresh);
    onPrepareScene(buildSceneFromManualText(fresh, { id: fresh.id }));
  };

  const openEditor = (tpl: ManualTextSlideData & { id: string; isBuiltIn: boolean }) => {
    const draft: ManualTextSlideData = {
      ...tpl,
      style: tpl.style ? { ...tpl.style } : { ...DEFAULT_BIBLE_STYLE, id: `tpl-style-${tpl.id}` },
    };
    setEditingIsBuiltIn(tpl.isBuiltIn);
    setEditingTpl(draft);
    onPrepareScene(buildSceneFromManualText(draft, { id: draft.id }));
  };

  const handleDuplicate = async (tpl: ManualTextSlideData) => {
    const copy: ManualTextSlideData = {
      ...tpl,
      id: `${sectionTab === 'ideales-umse' ? 'ideal' : 'tpl'}-${Date.now()}`,
      title: `${tpl.title} (copia)`,
      hidden: false,
      pinnedToClub: false,
      style: tpl.style ? { ...tpl.style } : undefined,
    };
    await onSaveCustomTemplate(copy);
    onNotify(`Duplicado como «${copy.title}».`);
  };

  const handleRemoveTemplate = async (
    tpl: ManualTextSlideData & { id: string; isBuiltIn: boolean }
  ) => {
    if (tpl.isBuiltIn) {
      await onSaveCustomTemplate({ ...tpl, hidden: true, pinnedToClub: false });
      onNotify(`«${tpl.title}» quitado de la vista (puedes restaurarlo con «↺ Restaurar»).`);
    } else {
      if (!window.confirm(`¿Eliminar permanentemente «${tpl.title}»?`)) return;
      await onDeleteCustomTemplate(tpl.id);
      onNotify(`«${tpl.title}» eliminado.`);
    }
  };

  const handleRestoreHidden = async () => {
    const targets = customTemplates.filter((c) => {
      if (!c.hidden || !c.id) return false;
      if (sectionTab === 'culto') return c.id.startsWith('tpl-starter-');
      return c.id.startsWith('manual-base-');
    });
    for (const t of targets) {
      if (t.id) await onDeleteCustomTemplate(t.id);
    }
    onNotify('Plantillas ocultas restauradas.');
  };

  const updateDraft = (patch: Partial<ManualTextSlideData>) => {
    if (!editingTpl) return;
    const next = { ...editingTpl, ...patch };
    setEditingTpl(next);
    onPrepareScene(buildSceneFromManualText(next, { id: next.id }));
  };

  const updateStyle = (patch: Partial<BibleStyleConfig>) => {
    if (!editingTpl) return;
    const base = editingTpl.style ?? { ...DEFAULT_BIBLE_STYLE, id: `tpl-style-${editingTpl.id ?? 'new'}` };
    updateDraft({ style: { ...base, ...patch } });
  };

  const handlePickBackgroundImage = async () => {
    const added = await window.jaProyecciones.importMediaFiles({
      mode: 'copy',
      category: 'fondos',
      source: 'background',
    });
    if (added.length > 0) {
      await onRefreshAssets();
      updateStyle({
        backgroundType: 'image',
        backgroundAssetId: added[0].id,
        backgroundImageFit: editingTpl?.style?.backgroundImageFit ?? 'cover',
      });
      onNotify(`Imagen de fondo aplicada: «${added[0].displayName}».`);
    }
  };

  return (
    <div className="module-shell">
      {/* FIXED STICKY HEADER */}
      <div className="module-sticky-bar">
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="segmented">
            <button
              className={`segmented-btn ${sectionTab === 'culto' ? 'active' : ''}`}
              onClick={() => setSectionTab('culto')}
            >
              🎨 Culto y Anuncios ({cultoTemplates.length})
            </button>
            <button
              className={`segmented-btn ${sectionTab === 'ideales-umse' ? 'active' : ''}`}
              onClick={() => setSectionTab('ideales-umse')}
            >
              📜 Textos de Ideales UMSE ({umseIdeals.length})
            </button>
          </div>

          <div className="row-wrap" style={{ gap: 5 }}>
            <button className="btn btn-xs btn-primary" onClick={openNewTemplate}>
              + {sectionTab === 'culto' ? 'Nueva plantilla' : 'Nuevo texto ideal'}
            </button>
            {hiddenCount > 0 && (
              <button
                className="btn btn-xs btn-ghost"
                onClick={() => void handleRestoreHidden()}
                title="Restaurar plantillas base ocultadas"
              >
                ↺ Restaurar ({hiddenCount})
              </button>
            )}
          </div>
        </div>

        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="search-input-wrap" style={{ flex: 1, minWidth: 190 }}>
            <span className="search-input-icon">🔍</span>
            <input
              className="input search-input-field"
              placeholder={
                sectionTab === 'culto'
                  ? 'Buscar plantilla de culto o anuncio...'
                  : 'Buscar texto de Voto, Ley, Lema, Blanco, Juramento...'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button className="search-clear-btn" onClick={() => setSearch('')} title="Limpiar">
                ✕
              </button>
            )}
          </div>

          <div className="segmented" style={{ flexWrap: 'wrap', padding: 1 }}>
            <button
              className={`segmented-btn ${categoryFilter === 'all' ? 'active' : ''}`}
              style={{ padding: '3px 7px', fontSize: 11 }}
              onClick={() => setCategoryFilter('all')}
            >
              Todos
            </button>
            {visibleMinistries.map((m) => (
              <button
                key={m.id}
                className={`segmented-btn ${normalizeMinistryId(categoryFilter) === m.id ? 'active' : ''}`}
                style={{ padding: '3px 7px', fontSize: 11 }}
                onClick={() => setCategoryFilter(m.id)}
                title={m.name}
              >
                {m.icon} {m.shortName || m.name}
              </button>
            ))}
            <button
              className="segmented-btn"
              style={{ padding: '3px 7px', fontSize: 11, color: 'var(--accent-gold)' }}
              onClick={onOpenMinistryManager}
              title="Crear, renombrar o fijar secciones y ministerios (MM, MIA, Esc. Sabática, etc.)"
            >
              + Sección
            </button>
          </div>
        </div>
      </div>

      {/* SCROLLABLE TEMPLATE GRID */}
      <div className="module-scroll-area">
        {sectionTab === 'ideales-umse' && (
          <div className="notice-banner" style={{ fontSize: 11.5 }}>
            Los textos oficiales UMSE viven aquí para no duplicar tus imágenes en <strong>Clubes e Ideales</strong>. Si en algún club te falta una imagen, pulsa <strong>«📌 Al club»</strong> para fijar esa plantilla dentro de su club.
          </div>
        )}

        {activeList.length === 0 ? (
          <div className="panel" style={{ textAlign: 'center', padding: 28 }}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Sin plantillas para este filtro</div>
            <button className="btn btn-sm btn-primary" onClick={openNewTemplate}>
              + Crear nueva plantilla
            </button>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
              gap: 10,
            }}
          >
            {activeList.map((tpl) => {
              const scene = buildSceneFromManualText(tpl, { id: tpl.id });
              const st = tpl.style ?? DEFAULT_BIBLE_STYLE;
              const bgAsset =
                st.backgroundType === 'image' && st.backgroundAssetId ? st.backgroundAssetId : null;
              const thumbBg = bgAsset
                ? `linear-gradient(rgba(6,18,36,0.52), rgba(6,18,36,0.72)), url("${buildAssetMediaUrl(bgAsset)}") center/cover`
                : st.backgroundType === 'solid'
                ? st.backgroundColor
                : st.backgroundGradient || 'linear-gradient(135deg, #071A38 0%, #1B75BC 100%)';

              return (
                <div
                  key={tpl.id}
                  className="media-card"
                  draggable
                  onDragStart={(e) => startDragItem(e, { kind: 'template', template: tpl }, tpl.title)}
                  onDragEnd={endDragItem}
                >
                  <div
                    className="media-thumb"
                    style={{
                      background: thumbBg,
                      padding: '10px 12px',
                      flexDirection: 'column',
                      textAlign: st.textAlign,
                      gap: 3,
                    }}
                    onClick={() => onPrepareScene(scene)}
                    onDoubleClick={() => onPublishScene(scene)}
                    title="Clic: Vista Previa · Doble clic: Proyectar en vivo"
                  >
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 800,
                        color: st.referenceColor ?? '#FFD100',
                        textShadow: '0 1px 4px rgba(0,0,0,0.7)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        maxWidth: '100%',
                      }}
                    >
                      {tpl.title}
                    </div>
                    <div
                      style={{
                        fontSize: 10.5,
                        color: st.textColor ?? '#F8FAFC',
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        textShadow: '0 1px 3px rgba(0,0,0,0.75)',
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {tpl.body}
                    </div>
                    <span
                      className="badge badge-ja-blue"
                      style={{ position: 'absolute', top: 5, left: 5, fontSize: 9.5 }}
                    >
                      {MINISTRY_LABELS[tpl.ministry ?? 'general'] ?? 'General'}
                    </span>
                    {bgAsset && (
                      <span
                        className="badge badge-gold"
                        style={{ position: 'absolute', top: 5, right: 5, fontSize: 9.5 }}
                      >
                        🖼
                      </span>
                    )}
                  </div>

                  <div className="media-card-body">
                    <div className="between" style={{ gap: 4 }}>
                      <strong
                        style={{
                          fontSize: 12,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={tpl.title}
                      >
                        {tpl.title}
                      </strong>
                      {tpl.sourcePages.length > 0 && (
                        <button
                          className="btn btn-xs btn-ghost"
                          onClick={() => onOpenManualPage(tpl.sourcePages[0])}
                          title="Ver en Manual UMSE"
                        >
                          p.{tpl.sourcePages[0]}
                        </button>
                      )}
                    </div>
                    <div className="media-card-actions">
                      <button className="btn btn-xs btn-primary" onClick={() => onPublishScene(scene)}>
                        ▶ Proyectar
                      </button>
                      <button className="btn btn-xs" onClick={() => openEditor(tpl)}>
                        ✎ Editar
                      </button>
                      <button
                        className={`btn btn-xs ${tpl.pinnedToClub ? 'btn-live' : ''}`}
                        onClick={async () => {
                          const nextPin = !tpl.pinnedToClub;
                          await onSaveCustomTemplate({ ...tpl, pinnedToClub: nextPin });
                          onNotify(
                            nextPin
                              ? `«${tpl.title}» fijado en Clubes e Ideales (${MINISTRY_LABELS[tpl.ministry ?? 'general'] ?? 'General'}).`
                              : `«${tpl.title}» retirado de Clubes e Ideales.`
                          );
                        }}
                        title="Fijar o quitar esta plantilla dentro de su club en Clubes e Ideales"
                      >
                        {tpl.pinnedToClub ? '📌 En club' : '📌 Al club'}
                      </button>
                      <button
                        className="btn btn-xs"
                        onClick={() => void handleDuplicate(tpl)}
                        title="Duplicar"
                      >
                        ⧉
                      </button>
                      {onAddTemplateToProgram && (
                        <button
                          className="btn btn-xs"
                          onClick={() => onAddTemplateToProgram(tpl)}
                          title="Agregar al Programa"
                        >
                          + Prog
                        </button>
                      )}
                      <button
                        className="btn btn-xs btn-danger"
                        onClick={() => void handleRemoveTemplate(tpl)}
                        title="Quitar / eliminar plantilla"
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SLIDE-OVER VISUAL TEMPLATE EDITOR DRAWER */}
      {editingTpl && (
        <div className="drawer-backdrop" onClick={() => setEditingTpl(null)}>
          <aside
            className="slide-drawer"
            style={{ width: 'min(95vw, 560px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="between"
              style={{ gap: 8, paddingBottom: 8, borderBottom: '1px solid var(--border-subtle)' }}
            >
              <strong style={{ fontSize: 14, color: 'var(--accent-gold)' }}>
                ✎ Editando: {editingTpl.title}
              </strong>
              <button className="btn btn-xs" onClick={() => setEditingTpl(null)}>
                ✕ Cerrar
              </button>
            </div>

            <div className="col" style={{ gap: 10, overflowY: 'auto', flex: 1, paddingRight: 4 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
                <div className="col" style={{ gap: 4 }}>
                  <label style={{ fontSize: 11, fontWeight: 700 }}>Título</label>
                  <input
                    className="input"
                    value={editingTpl.title}
                    onChange={(e) => updateDraft({ title: e.target.value })}
                  />
                </div>
                <div className="col" style={{ gap: 4 }}>
                  <label style={{ fontSize: 11, fontWeight: 700 }}>Subtítulo (opcional)</label>
                  <input
                    className="input"
                    value={editingTpl.subtitle ?? ''}
                    onChange={(e) => updateDraft({ subtitle: e.target.value || undefined })}
                  />
                </div>
              </div>

              <div className="row" style={{ gap: 8 }}>
                <div className="col" style={{ gap: 4, flex: 1 }}>
                  <label style={{ fontSize: 11, fontWeight: 700 }}>Ministerio / Sección</label>
                  <select
                    className="select"
                    value={normalizeMinistryId(editingTpl.ministry)}
                    onChange={(e) => {
                      const picked = findMinistryById(e.target.value, settings.customMinistries);
                      updateDraft({ ministry: picked.id, accentColor: picked.color });
                    }}
                  >
                    {visibleMinistries.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.icon} {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 16, fontSize: 12, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(editingTpl.pinnedToClub)}
                    onChange={(e) => updateDraft({ pinnedToClub: e.target.checked })}
                  />
                  📌 Mostrar también en Clubes e Ideales
                </label>
              </div>

              <div className="col" style={{ gap: 4 }}>
                <label style={{ fontSize: 11, fontWeight: 700 }}>Texto de la plantilla</label>
                <textarea
                  className="textarea"
                  rows={5}
                  value={editingTpl.body}
                  onChange={(e) => updateDraft({ body: e.target.value })}
                />
              </div>

              {(() => {
                const st = editingTpl.style ?? DEFAULT_BIBLE_STYLE;
                return (
                  <div className="col" style={{ gap: 10 }}>
                    <div className="panel col" style={{ gap: 6 }}>
                      <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-gold)' }}>
                        Tipografía ({st.fontSize} cqw)
                      </label>
                      <select
                        className="select"
                        value={st.fontFamily}
                        onChange={(e) => updateStyle({ fontFamily: e.target.value })}
                      >
                        <option value="Segoe UI, system-ui, sans-serif">Segoe UI (Sans)</option>
                        <option value="Georgia, Cambria, serif">Georgia (Serif)</option>
                        <option value="Calibri, Arial, sans-serif">Calibri</option>
                        <option value="Verdana, Geneva, sans-serif">Verdana</option>
                      </select>
                      <input
                        type="range"
                        className="range-slider"
                        min={1.8}
                        max={5.4}
                        step={0.1}
                        value={st.fontSize}
                        onChange={(e) => updateStyle({ fontSize: Number(e.target.value) })}
                      />
                      <div className="row" style={{ gap: 6 }}>
                        <select
                          className="select"
                          style={{ flex: 1 }}
                          value={st.fontWeight}
                          onChange={(e) =>
                            updateStyle({ fontWeight: e.target.value as BibleStyleConfig['fontWeight'] })
                          }
                        >
                          <option value="normal">Normal</option>
                          <option value="semibold">Seminegrita</option>
                          <option value="bold">Negrita</option>
                        </select>
                        <input
                          type="color"
                          value={st.textColor}
                          onChange={(e) => updateStyle({ textColor: e.target.value })}
                          title="Color del texto"
                        />
                        <input
                          type="color"
                          value={st.referenceColor ?? '#FFD100'}
                          onChange={(e) => updateStyle({ referenceColor: e.target.value })}
                          title="Color del título"
                        />
                      </div>
                    </div>

                    <div className="panel col" style={{ gap: 6 }}>
                      <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-gold)' }}>
                        Fondo e imagen (placa {Math.round(st.plateOpacity * 100)}%)
                      </label>
                      <select
                        className="select"
                        value={st.backgroundType}
                        onChange={(e) =>
                          updateStyle({
                            backgroundType: e.target.value as BibleStyleConfig['backgroundType'],
                          })
                        }
                      >
                        <option value="gradient">Degradado azul JA</option>
                        <option value="solid">Color sólido</option>
                        <option value="image">Imagen local (PNG/JPG/WebP)</option>
                      </select>
                      {st.backgroundType === 'solid' && (
                        <input
                          type="color"
                          value={st.backgroundColor}
                          onChange={(e) => updateStyle({ backgroundColor: e.target.value })}
                        />
                      )}
                      {st.backgroundType === 'image' && (
                        <div className="col" style={{ gap: 5 }}>
                          <div className="row" style={{ gap: 5 }}>
                            <button
                              className="btn btn-xs btn-primary"
                              style={{ flex: 1 }}
                              onClick={() => void handlePickBackgroundImage()}
                            >
                              🖼 Elegir imagen de fondo...
                            </button>
                            <select
                              className="select"
                              value={st.backgroundImageFit ?? 'cover'}
                              onChange={(e) =>
                                updateStyle({ backgroundImageFit: e.target.value as 'contain' | 'cover' })
                              }
                            >
                              <option value="cover">Cubrir</option>
                              <option value="contain">Contener</option>
                            </select>
                          </div>
                          <select
                            className="select"
                            value={st.backgroundAssetId ?? ''}
                            onChange={(e) =>
                              updateStyle({ backgroundAssetId: e.target.value || undefined })
                            }
                          >
                            <option value="">— Elegir de biblioteca —</option>
                            {backgroundImages.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.displayName}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <div className="row" style={{ gap: 6 }}>
                        <input
                          type="color"
                          value={st.plateColor}
                          onChange={(e) => updateStyle({ plateColor: e.target.value })}
                          title="Color de placa"
                        />
                        <input
                          type="range"
                          className="range-slider"
                          style={{ flex: 1 }}
                          min={0}
                          max={1}
                          step={0.05}
                          value={st.plateOpacity}
                          onChange={(e) => updateStyle({ plateOpacity: Number(e.target.value) })}
                        />
                        <label style={{ fontSize: 11 }}>
                          <input
                            type="checkbox"
                            checked={Boolean(st.textShadow)}
                            onChange={(e) => updateStyle({ textShadow: e.target.checked })}
                          />{' '}
                          Sombra
                        </label>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="row-wrap" style={{ gap: 6, paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
              <button
                className="btn btn-sm btn-primary"
                style={{ flex: 1 }}
                onClick={async () => {
                  const saved = await onSaveCustomTemplate({ ...editingTpl, hidden: false });
                  setEditingTpl(saved);
                  onPrepareScene(buildSceneFromManualText(saved, { id: saved.id }));
                  onNotify(`«${saved.title}» guardado.`);
                }}
              >
                💾 Guardar
              </button>
              <button
                className="btn btn-sm btn-live"
                style={{ flex: 1 }}
                onClick={async () => {
                  const saved = await onSaveCustomTemplate({ ...editingTpl, hidden: false });
                  setEditingTpl(saved);
                  onPublishScene(buildSceneFromManualText(saved, { id: saved.id }));
                }}
              >
                ▶ Guardar y Proyectar
              </button>
              {editingIsBuiltIn && editingTpl.id && (
                <button
                  className="btn btn-sm btn-warn"
                  onClick={async () => {
                    await onDeleteCustomTemplate(editingTpl.id!);
                    setEditingTpl(null);
                    onNotify('Restaurado al texto original.');
                  }}
                >
                  Restaurar original
                </button>
              )}
              {editingTpl.id && (
                <button
                  className="btn btn-sm btn-danger"
                  onClick={async () => {
                    if (editingIsBuiltIn) {
                      await onSaveCustomTemplate({ ...editingTpl, hidden: true, pinnedToClub: false });
                      setEditingTpl(null);
                      onNotify('Quitado de la vista.');
                    } else {
                      if (!window.confirm(`¿Eliminar permanentemente «${editingTpl.title}»?`)) return;
                      await onDeleteCustomTemplate(editingTpl.id!);
                      setEditingTpl(null);
                      onNotify('Eliminado.');
                    }
                  }}
                >
                  🗑 Quitar
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
