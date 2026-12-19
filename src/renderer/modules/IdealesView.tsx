// =============================================================================
// JA PROYECCIONES LAB — Módulo Clubes e Ideales (Tablero Visual sin Duplicados)
// Prioridad 100% a tus imágenes y videos reales por Club (cero textos repetidos).
// - Una sola cuadrícula limpia por club ordenada (Himno → Voto → Ley → Lema → Emblema)
// - Pendientes ocultos por defecto tras botón «Pendientes (N) ▾»
// - Control total en cada tarjeta: Proyectar, +Prog, Reordenar ←/→, Mover de club,
//   Renombrar, Cambiar archivo y Quitar (sin borrar archivos del disco).
// - Los textos editables UMSE viven en «Plantillas → Textos de Ideales (UMSE)» y
//   solo aparecen aquí si decides fijar alguno con «📌 Enviar al club».
// =============================================================================

import React, { useMemo, useState } from 'react';
import type {
  Asset,
  ManualTextSlideData,
  MinistryId,
  ScenePayload,
  Settings,
} from '../../shared/types';
import { MINISTRY_LABELS } from '../../data/catalog';
import { findMinistryById, getVisibleMinistries, normalizeMinistryId } from '../../shared/ministries';
import { normalizeSearchText } from '../../shared/utils';
import { buildAssetMediaUrl, buildSceneFromAsset, buildSceneFromManualText } from '../sceneBuilder';
import { endDragItem, startDragItem } from '../dragPayload';
import { VideoPosterThumb } from '../components/VideoPosterThumb';

interface Props {
  settings: Settings;
  assets: Asset[];
  customTemplates: ManualTextSlideData[];
  onRefreshAssets: () => Promise<void>;
  onUpdateSettings: (patch: Partial<Settings>) => Promise<void>;
  onSaveCustomTemplate: (tpl: ManualTextSlideData) => Promise<void>;
  onPrepareScene: (scene: ScenePayload) => void;
  onPublishScene: (scene: ScenePayload) => void;
  onPlaySoloAudio: (opts: { assetId: string; mediaUrl: string; title: string }) => void;
  onAddIdealToProgram?: (tpl: ManualTextSlideData) => void;
  onAddAssetToProgram?: (asset: Asset) => void;
  onOpenPlantillasIdeales: () => void;
  onOpenMinistryManager?: () => void;
  onNotify: (msg: string) => void;
}

const CATEGORY_FOR_CLUB: Partial<Record<MinistryId, Asset['category']>> = {
  aventureros: 'aventureros',
  conquistadores: 'conquistadores',
  gm: 'guias-mayores',
  ja: 'ja-lj',
  lj: 'ja-lj',
  mexico: 'honores-mexico',
  biblia: 'honores-biblia',
  general: 'musica-ceremonial',
};

function getClubBucket(m?: MinistryId): MinistryId {
  return normalizeMinistryId(m);
}

function getNaturalClubWeight(asset: Asset): number {
  const n = normalizeSearchText(`${asset.displayName} ${asset.id}`);
  if (n.includes('himno') || n.includes('canto') || n.includes('dios guarde')) return 10;
  if (n.includes('voto') || n.includes('juramento')) return 20;
  if (n.includes('ley')) return 30;
  if (n.includes('blanco')) return 40;
  if (n.includes('lema')) return 50;
  if (n.includes('legion')) return 60;
  if (asset.mediaType === 'audio') return 80;
  return 70;
}

function getCardKindBadge(asset: Asset): { label: string; cls: string } {
  const n = normalizeSearchText(`${asset.displayName} ${asset.id}`);
  if (n.includes('himno') || n.includes('canto') || n.includes('dios guarde')) {
    return { label: '🎵 HIMNO', cls: 'badge-warn' };
  }
  if (n.includes('voto') || n.includes('juramento')) return { label: 'VOTO', cls: 'badge-gold' };
  if (n.includes('ley')) return { label: 'LEY', cls: 'badge-ja-blue' };
  if (n.includes('lema')) return { label: 'LEMA', cls: 'badge-live' };
  if (n.includes('blanco')) return { label: 'BLANCO', cls: 'badge-info' };
  if (asset.mediaType === 'video') return { label: 'VIDEO', cls: 'badge-live' };
  if (asset.mediaType === 'audio') return { label: 'AUDIO', cls: 'badge-warn' };
  return { label: 'IMAGEN', cls: 'badge-live' };
}

export const IdealesView: React.FC<Props> = ({
  settings,
  assets,
  customTemplates,
  onRefreshAssets,
  onUpdateSettings,
  onSaveCustomTemplate,
  onPrepareScene,
  onPublishScene,
  onPlaySoloAudio,
  onAddIdealToProgram,
  onAddAssetToProgram,
  onOpenPlantillasIdeales,
  onOpenMinistryManager,
  onNotify,
}) => {
  const [clubFilter, setClubFilter] = useState<MinistryId | 'all'>('aventureros');
  const [search, setSearch] = useState('');
  const [showPending, setShowPending] = useState(false);
  const [manageCardId, setManageCardId] = useState<string | null>(null);
  const [collapsedClubs, setCollapsedClubs] = useState<Record<string, boolean>>({});
  const [renamingAsset, setRenamingAsset] = useState<Asset | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const visibleMinistries = useMemo(
    () => getVisibleMinistries(settings.customMinistries),
    [settings.customMinistries]
  );

  const hiddenIds = useMemo(() => new Set(settings.hiddenClubAssetIds ?? []), [settings.hiddenClubAssetIds]);
  const clubOrders = useMemo(() => settings.clubAssetOrder ?? {}, [settings.clubAssetOrder]);

  // All club & ministry assets (catalog + user-added club/ministry images/videos/audios)
  const allClubAssets = useMemo(
    () =>
      assets.filter(
        (a) =>
          a.source === 'catalog-22' ||
          a.source === 'catalog-pending' ||
          a.category === 'aventureros' ||
          a.category === 'conquistadores' ||
          a.category === 'guias-mayores' ||
          a.category === 'ja-lj' ||
          a.category === 'honores-mexico' ||
          a.category === 'honores-biblia' ||
          a.category === 'musica-ceremonial' ||
          (Boolean(a.ministry) && normalizeMinistryId(a.ministry) !== 'general')
      ),
    [assets]
  );

  // Only explicitly pinned text templates appear in the visual club board!
  const pinnedTextTemplates = useMemo(
    () => customTemplates.filter((t) => Boolean(t.pinnedToClub) && !t.hidden),
    [customTemplates]
  );

  const pendingCount = useMemo(
    () => allClubAssets.filter((a) => a.status !== 'available' && !hiddenIds.has(a.id)).length,
    [allClubAssets, hiddenIds]
  );

  const hiddenCount = hiddenIds.size;

  const sortAssetsForClub = (clubKey: MinistryId, list: Asset[]): Asset[] => {
    const customOrder = clubOrders[clubKey] ?? [];
    const orderIdx = new Map(customOrder.map((id, i) => [id, i]));
    return [...list].sort((a, b) => {
      const ia = orderIdx.has(a.id) ? orderIdx.get(a.id)! : 9999;
      const ib = orderIdx.has(b.id) ? orderIdx.get(b.id)! : 9999;
      if (ia !== ib) return ia - ib;
      const wa = getNaturalClubWeight(a);
      const wb = getNaturalClubWeight(b);
      if (wa !== wb) return wa - wb;
      return a.displayName.localeCompare(b.displayName, 'es', { numeric: true });
    });
  };

  const clubsBoard = useMemo(() => {
    const q = normalizeSearchText(search);
    const targetClubs =
      clubFilter === 'all' ? visibleMinistries.map((m) => m.id) : [clubFilter];

    return targetClubs.map((clubKey) => {
      const minInfo = findMinistryById(clubKey, settings.customMinistries);
      const matchingAssets = allClubAssets.filter((a) => {
        if (hiddenIds.has(a.id)) return false;
        if (getClubBucket(a.ministry) !== clubKey) return false;
        if (q && !normalizeSearchText(`${a.displayName} ${a.relativePath ?? ''} ${a.tags.join(' ')}`).includes(q)) {
          return false;
        }
        return true;
      });

      const availableAssets = sortAssetsForClub(
        clubKey,
        matchingAssets.filter((a) => a.status === 'available')
      );
      const pendingAssets = matchingAssets.filter((a) => a.status !== 'available');

      const pinnedTexts = pinnedTextTemplates.filter((t) => {
        if (getClubBucket(t.ministry) !== clubKey) return false;
        if (q && !normalizeSearchText(`${t.title} ${t.body}`).includes(q)) return false;
        return true;
      });

      return {
        clubKey,
        label: minInfo?.name ?? MINISTRY_LABELS[clubKey] ?? clubKey,
        availableAssets,
        pendingAssets,
        pinnedTexts,
      };
    });
  }, [allClubAssets, hiddenIds, clubOrders, pinnedTextTemplates, clubFilter, search, visibleMinistries, settings.customMinistries]);

  const handleAddFilesToClub = async (club: MinistryId) => {
    const minInfo = findMinistryById(club, settings.customMinistries);
    const added = await window.jaProyecciones.importMediaFiles({
      mode: 'link',
      category: CATEGORY_FOR_CLUB[club] ?? 'videos',
      ministry: club,
    });
    if (added.length > 0) {
      await onRefreshAssets();
      onNotify(`${added.length} archivo(s) agregados a ${minInfo.name}.`);
    }
  };

  const handleMoveAssetOrder = async (clubKey: MinistryId, list: Asset[], assetId: string, dir: -1 | 1) => {
    const ids = list.map((a) => a.id);
    const idx = ids.indexOf(assetId);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= ids.length) return;
    const swapped = [...ids];
    [swapped[idx], swapped[nextIdx]] = [swapped[nextIdx], swapped[idx]];
    await onUpdateSettings({
      clubAssetOrder: {
        ...(settings.clubAssetOrder ?? {}),
        [clubKey]: swapped,
      },
    });
  };

  const handleMoveAssetToClub = async (asset: Asset, newClub: MinistryId) => {
    await window.jaProyecciones.updateAsset(asset.id, {
      ministry: newClub,
      category: CATEGORY_FOR_CLUB[newClub] ?? asset.category,
    });
    await onRefreshAssets();
    setManageCardId(null);
    onNotify(`«${asset.displayName}» movido a ${MINISTRY_LABELS[newClub] ?? newClub}.`);
  };

  const handleRenameAsset = (asset: Asset) => {
    setRenamingAsset(asset);
    setRenameDraft(asset.displayName);
  };

  const commitRenameAsset = async () => {
    if (!renamingAsset) return;
    const trimmed = renameDraft.trim();
    if (!trimmed) return;
    await window.jaProyecciones.updateAsset(renamingAsset.id, { displayName: trimmed });
    await onRefreshAssets();
    setRenamingAsset(null);
    setManageCardId(null);
    onNotify(`Renombrado a «${trimmed}».`);
  };

  const handleRemoveAssetFromBoard = async (asset: Asset) => {
    const isCatalog = asset.source === 'catalog-22' || asset.source === 'catalog-pending';
    if (isCatalog) {
      await onUpdateSettings({
        hiddenClubAssetIds: Array.from(new Set([...(settings.hiddenClubAssetIds ?? []), asset.id])),
      });
      setManageCardId(null);
      onNotify(`«${asset.displayName}» ocultado de la vista (puedes restaurarlo cuando quieras).`);
    } else {
      if (!window.confirm(`¿Quitar «${asset.displayName}» del club? (No borra tu archivo del disco)`)) return;
      await window.jaProyecciones.deleteAsset(asset.id);
      await onRefreshAssets();
      setManageCardId(null);
      onNotify(`«${asset.displayName}» quitado.`);
    }
  };

  const handleRestoreHidden = async () => {
    await onUpdateSettings({ hiddenClubAssetIds: [] });
    onNotify('Tarjetas ocultas restauradas.');
  };

  const renderAssetCard = (asset: Asset, clubKey: MinistryId, clubList: Asset[], idx: number) => {
    const available = asset.status === 'available';
    const mediaUrl = buildAssetMediaUrl(asset.id);
    const scene = buildSceneFromAsset(asset, 'contain');
    const badge = getCardKindBadge(asset);
    const isManaging = manageCardId === asset.id;

    return (
      <div
        key={asset.id}
        className={`media-card ${isManaging ? 'selected' : ''}`}
        draggable={available}
        onDragStart={(e) =>
          available && startDragItem(e, { kind: 'asset', assetId: asset.id }, asset.displayName)
        }
        onDragEnd={endDragItem}
      >
        <div
          className="media-thumb"
          onClick={() => available && onPrepareScene(scene)}
          onDoubleClick={() => available && onPublishScene(scene)}
          title={available ? 'Clic: Vista Previa · Doble clic: Proyectar' : 'Sin archivo vinculado'}
        >
          {available && asset.mediaType === 'image' ? (
            <img src={mediaUrl} alt={asset.displayName} style={{ objectFit: 'contain' }} loading="lazy" />
          ) : available && asset.mediaType === 'video' ? (
            <VideoPosterThumb src={mediaUrl} alt={asset.displayName} />
          ) : available && asset.mediaType === 'audio' ? (
            <div style={{ fontSize: 28, color: 'var(--accent-gold)' }}>♫</div>
          ) : (
            <div style={{ textAlign: 'center', padding: 8, fontSize: 11, color: '#FCD34D' }}>
              Sin archivo vinculado
            </div>
          )}
          <span
            className={`badge ${available ? badge.cls : 'badge-danger'}`}
            style={{ position: 'absolute', top: 5, left: 5, fontSize: 9.5 }}
          >
            {available ? badge.label : 'PENDIENTE'}
          </span>
        </div>

        <div className="media-card-body">
          <div className="media-card-title" title={asset.displayName}>
            {asset.displayName}
          </div>

          <div className="media-card-actions">
            {available ? (
              <>
                <button className="btn btn-xs btn-primary" onClick={() => onPublishScene(scene)}>
                  ▶ Proyectar
                </button>
                {(asset.mediaType === 'audio' || asset.mediaType === 'video') && (
                  <button
                    className="btn btn-xs"
                    onClick={() => onPlaySoloAudio({ assetId: asset.id, mediaUrl, title: asset.displayName })}
                    title="Reproducir solo audio"
                  >
                    ♫
                  </button>
                )}
                {onAddAssetToProgram && (
                  <button
                    className="btn btn-xs"
                    onClick={() => onAddAssetToProgram(asset)}
                    title="Agregar al Programa de culto"
                  >
                    + Prog
                  </button>
                )}
              </>
            ) : (
              <button
                className="btn btn-xs btn-warn"
                onClick={async () => {
                  const updated = await window.jaProyecciones.relinkAsset(asset.id);
                  if (updated) {
                    await onRefreshAssets();
                    onNotify(`Vinculado: «${updated.displayName}».`);
                  }
                }}
              >
                + Vincular
              </button>
            )}
            <button
              className={`btn btn-xs ${isManaging ? 'btn-active-toggle' : 'btn-ghost'}`}
              style={{ marginLeft: 'auto' }}
              onClick={() => setManageCardId(isManaging ? null : asset.id)}
              title="Organizar tarjeta: mover de club, reordenar, renombrar, cambiar o quitar"
            >
              ⚙
            </button>
          </div>

          {/* Inline quick organize controls (when ⚙ is active) */}
          {isManaging && (
            <div
              className="col"
              style={{
                gap: 5,
                marginTop: 6,
                paddingTop: 6,
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              {available && (
                <div className="row" style={{ gap: 4 }}>
                  <button
                    className="btn btn-xs"
                    style={{ flex: 1 }}
                    disabled={idx <= 0}
                    onClick={() => void handleMoveAssetOrder(clubKey, clubList, asset.id, -1)}
                    title="Mover a la izquierda"
                  >
                    ← Mover
                  </button>
                  <button
                    className="btn btn-xs"
                    style={{ flex: 1 }}
                    disabled={idx >= clubList.length - 1}
                    onClick={() => void handleMoveAssetOrder(clubKey, clubList, asset.id, 1)}
                    title="Mover a la derecha"
                  >
                    Mover →
                  </button>
                </div>
              )}

              <select
                className="select"
                style={{ padding: '3px 6px', fontSize: 11 }}
                value={clubKey}
                onChange={(e) => void handleMoveAssetToClub(asset, e.target.value as MinistryId)}
                title="Mover a otro club o ministerio"
              >
                {visibleMinistries.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.icon} {m.name}
                  </option>
                ))}
              </select>

              <div className="row-wrap" style={{ gap: 4 }}>
                <button className="btn btn-xs" onClick={() => void handleRenameAsset(asset)}>
                  ✎ Nombre
                </button>
                <button
                  className="btn btn-xs"
                  onClick={async () => {
                    const updated = await window.jaProyecciones.relinkAsset(asset.id);
                    if (updated) {
                      await onRefreshAssets();
                      setManageCardId(null);
                      onNotify(`Archivo reemplazado en «${updated.displayName}».`);
                    }
                  }}
                >
                  Archivo
                </button>
                <button
                  className="btn btn-xs btn-danger"
                  onClick={() => void handleRemoveAssetFromBoard(asset)}
                >
                  🗑 Quitar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderPinnedTextCard = (tpl: ManualTextSlideData) => {
    const scene = buildSceneFromManualText(tpl, { id: tpl.id });
    const bgAsset = tpl.style?.backgroundType === 'image' && tpl.style.backgroundAssetId ? tpl.style.backgroundAssetId : null;
    const thumbBg = bgAsset
      ? `linear-gradient(rgba(6,18,36,0.55), rgba(6,18,36,0.75)), url("${buildAssetMediaUrl(bgAsset)}") center/cover`
      : tpl.style?.backgroundGradient || 'linear-gradient(135deg, #071A38 0%, #1B75BC 100%)';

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
          style={{ background: thumbBg, padding: '8px 10px', flexDirection: 'column', gap: 3, textAlign: 'center' }}
          onClick={() => onPrepareScene(scene)}
          onDoubleClick={() => onPublishScene(scene)}
          title="Clic: Vista Previa · Doble clic: Proyectar"
        >
          <div style={{ fontSize: 12, fontWeight: 800, color: '#FFD100' }}>{tpl.title}</div>
          <div
            style={{
              fontSize: 10,
              color: '#F8FAFC',
              display: '-webkit-box',
              WebkitLineClamp: 3,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {tpl.body}
          </div>
          <span className="badge badge-info" style={{ position: 'absolute', top: 5, left: 5, fontSize: 9 }}>
            📌 TEXTO
          </span>
        </div>
        <div className="media-card-body">
          <div className="media-card-title">{tpl.title}</div>
          <div className="media-card-actions">
            <button className="btn btn-xs btn-primary" onClick={() => onPublishScene(scene)}>
              ▶ Proyectar
            </button>
            {onAddIdealToProgram && (
              <button className="btn btn-xs" onClick={() => onAddIdealToProgram(tpl)}>
                + Prog
              </button>
            )}
            <button
              className="btn btn-xs btn-danger"
              style={{ marginLeft: 'auto' }}
              onClick={async () => {
                await onSaveCustomTemplate({ ...tpl, pinnedToClub: false });
                onNotify(`«${tpl.title}» quitado del club (sigue disponible en Plantillas).`);
              }}
              title="Desfijar de este club"
            >
              ✕
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="module-shell">
      {/* FIXED STICKY BAR — ZERO DUPLICATES, CLEAN CLUB SELECTOR */}
      <div className="module-sticky-bar">
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="search-input-wrap" style={{ flex: 1, minWidth: 180 }}>
            <span className="search-input-icon">🔍</span>
            <input
              className="input search-input-field"
              placeholder="Buscar imagen, himno, voto o club... (Clic: Previa · Doble clic: Proyectar)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button className="search-clear-btn" onClick={() => setSearch('')} title="Limpiar">
                ✕
              </button>
            )}
          </div>

          <div className="row-wrap" style={{ gap: 5 }}>
            <button
              className="btn btn-xs btn-primary"
              onClick={() =>
                void handleAddFilesToClub(clubFilter === 'all' ? 'aventureros' : clubFilter)
              }
              title="Cargar imágenes o videos directamente al club seleccionado"
            >
              + Agregar imagen / video
            </button>
            <button
              className="btn btn-xs"
              onClick={onOpenPlantillasIdeales}
              title="Ir a Plantillas → Textos de Ideales (UMSE) si necesitas texto editable"
            >
              🎨 Textos UMSE
            </button>
            <button
              className="btn btn-xs"
              onClick={async () => {
                const folder = await window.jaProyecciones.selectFolder('Seleccionar carpeta raíz de clubes');
                if (!folder) return;
                const res = await window.jaProyecciones.scanCeremonialLibrary(folder);
                await onRefreshAssets();
                onNotify(`Carpeta escaneada: ${res.matchedCatalogCount}/22 recursos vinculados.`);
              }}
            >
              📁 Escanear carpeta
            </button>
            {pendingCount > 0 && (
              <button
                className={`btn btn-xs ${showPending ? 'btn-warn' : ''}`}
                onClick={() => setShowPending((v) => !v)}
                title="Mostrar u ocultar espacios sin archivo vinculado"
              >
                Pendientes ({pendingCount}) {showPending ? '▾' : '▸'}
              </button>
            )}
            {hiddenCount > 0 && (
              <button
                className="btn btn-xs btn-ghost"
                onClick={() => void handleRestoreHidden()}
                title="Restaurar tarjetas que quitaste de la vista"
              >
                ↺ Restaurar ({hiddenCount})
              </button>
            )}
          </div>
        </div>

        {/* Clean Dynamic Ministry & Club Selector */}
        <div className="segmented" style={{ flexWrap: 'wrap' }}>
          <button
            className={`segmented-btn ${clubFilter === 'all' ? 'active' : ''}`}
            style={{ padding: '4px 9px', fontSize: 11.5 }}
            onClick={() => setClubFilter('all')}
          >
            ⚜ Todos
          </button>
          {visibleMinistries.map((m) => (
            <button
              key={m.id}
              className={`segmented-btn ${clubFilter === m.id ? 'active' : ''}`}
              style={{ padding: '4px 9px', fontSize: 11.5 }}
              onClick={() => setClubFilter(m.id)}
              title={m.name}
            >
              {m.icon} {m.shortName || m.name}
            </button>
          ))}
          {onOpenMinistryManager && (
            <button
              className="segmented-btn"
              style={{ padding: '4px 9px', fontSize: 11.5, color: 'var(--accent-gold)' }}
              onClick={onOpenMinistryManager}
              title="Crear, editar o fijar ministerios en la barra lateral"
            >
              + Ministerio
            </button>
          )}
        </div>
      </div>

      {/* SCROLLABLE CLEAN VISUAL BOARD */}
      <div className="module-scroll-area">
        {clubsBoard.map((club) => {
          const totalReady = club.availableAssets.length + club.pinnedTexts.length;
          if (clubFilter === 'all' && totalReady === 0 && (!showPending || club.pendingAssets.length === 0)) {
            return null;
          }
          const isCollapsed = clubFilter === 'all' && Boolean(collapsedClubs[club.clubKey]);

          return (
            <div key={club.clubKey} className="collapsible-section">
              <div className="collapsible-header" style={{ padding: '7px 12px' }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: 0, flex: 1, justifyContent: 'flex-start', gap: 8 }}
                  onClick={() =>
                    setCollapsedClubs((prev) => ({ ...prev, [club.clubKey]: !prev[club.clubKey] }))
                  }
                >
                  {clubFilter === 'all' && (
                    <span className="collapsible-chevron">{isCollapsed ? '▸' : '▾'}</span>
                  )}
                  <strong style={{ color: 'var(--accent-gold)', fontSize: 13 }}>{club.label}</strong>
                  <span className="badge badge-live">{totalReady} listos</span>
                  {showPending && club.pendingAssets.length > 0 && (
                    <span className="badge badge-warn">{club.pendingAssets.length} pend.</span>
                  )}
                </button>
                <button
                  className="btn btn-xs"
                  onClick={() => void handleAddFilesToClub(club.clubKey)}
                >
                  + Agregar a {club.label}
                </button>
              </div>

              {!isCollapsed && (
                <div className="collapsible-body col" style={{ gap: 10 }}>
                  {totalReady === 0 && (!showPending || club.pendingAssets.length === 0) ? (
                    <div className="between" style={{ flexWrap: 'wrap', gap: 8, padding: '6px 2px' }}>
                      <span className="muted" style={{ fontSize: 12 }}>
                        Aún no hay imágenes o videos cargados en <strong>{club.label}</strong>.
                      </span>
                      <div className="row-wrap" style={{ gap: 6 }}>
                        <button
                          className="btn btn-xs btn-primary"
                          onClick={() => void handleAddFilesToClub(club.clubKey)}
                        >
                          + Cargar imagen / video
                        </button>
                        <button className="btn btn-xs" onClick={onOpenPlantillasIdeales}>
                          Ver texto UMSE en Plantillas
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="media-grid">
                      {club.availableAssets.map((a, i) =>
                        renderAssetCard(a, club.clubKey, club.availableAssets, i)
                      )}
                      {club.pinnedTexts.map(renderPinnedTextCard)}
                      {showPending &&
                        club.pendingAssets.map((a, i) =>
                          renderAssetCard(a, club.clubKey, club.pendingAssets, i)
                        )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {renamingAsset && (
        <div
          className="modal-backdrop"
          onClick={() => setRenamingAsset(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(3, 10, 22, 0.72)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            className="panel col"
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 420, gap: 10, padding: 16 }}
          >
            <strong>Renombrar tarjeta</strong>
            <input
              className="input"
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void commitRenameAsset();
                if (e.key === 'Escape') setRenamingAsset(null);
              }}
              placeholder="Nuevo nombre para esta tarjeta"
            />
            <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
              <button className="btn btn-sm" onClick={() => setRenamingAsset(null)}>
                Cancelar
              </button>
              <button
                className="btn btn-sm btn-primary"
                disabled={!renameDraft.trim()}
                onClick={() => void commitRenameAsset()}
              >
                Guardar nombre
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
