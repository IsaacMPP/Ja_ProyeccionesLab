// =============================================================================
// JA PROYECCIONES LAB — Universal Quick Command Palette (Ctrl+K / Cmd+K)
// Jump in <2 seconds to any Hymn (e.g. "412"), Bible verse ("Juan 3:16"),
// Video, Image, Audio, PDF, Slide, Template, or saved YouTube clip!
// =============================================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  Asset,
  BibleStyleConfig,
  BibleVerse,
  BibleVersion,
  HymnalMediaItem,
  ManualTextSlideData,
  ScenePayload,
  Settings,
  Slide,
} from '../../shared/types';
import { DEFAULT_BIBLE_STYLE, normalizeSearchText } from '../../shared/utils';
import { findMinistryById } from '../../shared/ministries';
import {
  buildAssetMediaUrl,
  buildHymnalMediaUrl,
  buildSceneFromAsset,
  buildSceneFromBible,
  buildSceneFromHymnalItem,
  buildSceneFromManualText,
  buildSceneFromSlide,
  buildSceneFromYouTube,
} from '../sceneBuilder';

interface PaletteResult {
  id: string;
  icon: string;
  badge: string;
  title: string;
  subtitle: string;
  scene: ScenePayload;
  soloAudio?: { assetId: string; mediaUrl: string; title: string };
}

interface Props {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  hymnalItems: HymnalMediaItem[];
  assets: Asset[];
  slides: Slide[];
  customTemplates: ManualTextSlideData[];
  bibleVersions: BibleVersion[];
  bibleStyles: BibleStyleConfig[];
  onPrepareScene: (scene: ScenePayload) => void;
  onPublishScene: (scene: ScenePayload) => void;
  onPlaySoloAudio: (opts: { assetId: string; mediaUrl: string; title: string }) => void;
  onNotify: (msg: string) => void;
}

export const CommandPalette: React.FC<Props> = ({
  open,
  onClose,
  settings,
  hymnalItems,
  assets,
  slides,
  customTemplates,
  bibleVersions,
  bibleStyles,
  onPrepareScene,
  onPublishScene,
  onPlaySoloAudio,
  onNotify,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [bibleHits, setBibleHits] = useState<BibleVerse[]>([]);
  const [searchingBible, setSearchingBible] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const activeBibleVersion = bibleVersions[0] ?? null;
  const activeBibleStyle = useMemo(() => {
    if (settings.activeBibleStyle) return settings.activeBibleStyle;
    if (settings.activeBibleStyleId) {
      const found = bibleStyles.find((s) => s.id === settings.activeBibleStyleId);
      if (found) return found;
    }
    return bibleStyles[0] ?? DEFAULT_BIBLE_STYLE;
  }, [settings.activeBibleStyle, settings.activeBibleStyleId, bibleStyles]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    setBibleHits([]);
    const t = window.setTimeout(() => inputRef.current?.focus(), 15);
    return () => window.clearTimeout(t);
  }, [open]);

  // Debounced live Bible query (supports "Juan 3:16", "Sal 23:1-4", or verse keywords)
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!activeBibleVersion || trimmed.length < 2 || /^\d+$/.test(trimmed)) {
      setBibleHits([]);
      setSearchingBible(false);
      return;
    }
    let cancelled = false;
    setSearchingBible(true);
    const timer = window.setTimeout(() => {
      void window.jaProyecciones
        .searchBibleVerses({ versionId: activeBibleVersion.id, query: trimmed, limit: 8 })
        .then((rows) => {
          if (!cancelled) {
            setBibleHits(rows);
            setSearchingBible(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setBibleHits([]);
            setSearchingBible(false);
          }
        });
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, activeBibleVersion]);

  const results = useMemo<PaletteResult[]>(() => {
    if (!open) return [];
    const raw = query.trim();
    const norm = normalizeSearchText(raw);
    const list: PaletteResult[] = [];

    // 1. Bible hits (including grouped range option when multiple consecutive verses match a reference)
    if (bibleHits.length > 0 && activeBibleVersion) {
      const versionLabel = activeBibleVersion.abbreviation || activeBibleVersion.name;
      const sameChapter =
        bibleHits.length > 1 &&
        bibleHits.every((v) => v.book === bibleHits[0].book && v.chapter === bibleHits[0].chapter);
      if (sameChapter) {
        const first = bibleHits[0];
        const last = bibleHits[bibleHits.length - 1];
        const ref = `${first.book} ${first.chapter}:${first.verse}-${last.verse}`;
        const combinedText = bibleHits.map((v) => `${v.verse} ${v.text}`).join(' ');
        list.push({
          id: `bib-range-${ref}`,
          icon: '📖',
          badge: `Biblia · ${versionLabel}`,
          title: `Rango completo: ${ref}`,
          subtitle: combinedText.slice(0, 110),
          scene: buildSceneFromBible({
            reference: ref,
            versionName: versionLabel,
            text: combinedText,
            style: activeBibleStyle,
          }),
        });
      }
      for (const v of bibleHits.slice(0, 6)) {
        const ref = `${v.book} ${v.chapter}:${v.verse}`;
        list.push({
          id: `bib-${v.book}-${v.chapter}-${v.verse}`,
          icon: '📖',
          badge: `Biblia · ${versionLabel}`,
          title: ref,
          subtitle: v.text,
          scene: buildSceneFromBible({
            reference: ref,
            versionName: versionLabel,
            text: v.text,
            style: activeBibleStyle,
          }),
        });
      }
    }

    // 2. Hymnal & Cantos JA (exact hymn number match first!)
    const digitsOnly = /^\d+$/.test(raw) ? Number(raw) : null;
    const hymnMatches = hymnalItems
      .filter((h) => {
        if (!norm) return true;
        if (digitsOnly !== null && h.number === digitsOnly) return true;
        return normalizeSearchText(`${h.numberLabel ?? ''} ${h.title} ${h.fileName}`).includes(norm);
      })
      .sort((a, b) => {
        if (digitsOnly !== null) {
          const aExact = a.number === digitsOnly ? 0 : 1;
          const bExact = b.number === digitsOnly ? 0 : 1;
          if (aExact !== bExact) return aExact - bExact;
        }
        return (a.number ?? 9999) - (b.number ?? 9999);
      })
      .slice(0, norm ? 10 : 5);

    for (const h of hymnMatches) {
      const num = h.numberLabel ? `${h.numberLabel} · ` : '';
      list.push({
        id: `hym-${h.id}`,
        icon: h.collectionId === 'cantos-juveniles' ? '🎶' : '🎵',
        badge: h.collectionId === 'cantos-juveniles' ? 'Cantos JA' : 'Himnario',
        title: `${num}${h.title}`,
        subtitle: h.mediaType === 'audio' ? 'Audio' : 'Video',
        scene: buildSceneFromHymnalItem(h, settings.defaultAspectFit),
        soloAudio: {
          assetId: h.id,
          mediaUrl: buildHymnalMediaUrl(h.id),
          title: `${num}${h.title}`,
        },
      });
    }

    // 3. Saved YouTube videos
    const ytList = (settings.savedYouTubeVideos ?? [])
      .filter((v) => !norm || normalizeSearchText(`${v.title} ${v.videoId}`).includes(norm))
      .slice(0, norm ? 5 : 2);
    for (const yt of ytList) {
      list.push({
        id: `yt-${yt.videoId}`,
        icon: '▶',
        badge: 'YouTube',
        title: yt.title,
        subtitle: yt.videoId,
        scene: buildSceneFromYouTube(yt),
        soloAudio: {
          assetId: `yt:${yt.videoId}`,
          mediaUrl: `youtube:${yt.videoId}`,
          title: `${yt.title} (YouTube · Solo audio)`,
        },
      });
    }

    // 4. Assets (Videos, Images, Audio, PDFs, Honors, Custom Ministries)
    const assetMatches = assets
      .filter((a) => a.status === 'available')
      .filter((a) => {
        if (!norm) return true;
        const min = findMinistryById(a.ministry, settings.customMinistries);
        return normalizeSearchText(
          `${a.displayName} ${a.category} ${a.tags.join(' ')} ${min.name} ${min.shortName ?? ''}`
        ).includes(norm);
      })
      .slice(0, norm ? 8 : 3);
    for (const a of assetMatches) {
      const icon =
        a.mediaType === 'video' ? '🎬' : a.mediaType === 'audio' ? '🔊' : a.mediaType === 'pdf' ? '📄' : '🖼';
      const min = findMinistryById(a.ministry, settings.customMinistries);
      list.push({
        id: `ast-${a.id}`,
        icon,
        badge: a.mediaType.toUpperCase(),
        title: a.displayName,
        subtitle: a.ministry && a.ministry !== 'general' ? `${min.icon} ${min.name}` : a.category,
        scene: buildSceneFromAsset(a, settings.defaultAspectFit),
        soloAudio:
          a.mediaType === 'audio' || a.mediaType === 'video'
            ? {
                assetId: a.id,
                mediaUrl: buildAssetMediaUrl(a.id),
                title: a.displayName,
              }
            : undefined,
      });
    }

    // 5. Slides 16:9 & Custom Templates
    const slideMatches = slides
      .filter((s) => !norm || normalizeSearchText(s.title).includes(norm))
      .slice(0, norm ? 5 : 2);
    for (const sl of slideMatches) {
      list.push({
        id: `sl-${sl.id}`,
        icon: '🖥',
        badge: 'Diapositiva',
        title: sl.title,
        subtitle: sl.templateCategory,
        scene: buildSceneFromSlide(sl),
      });
    }

    const tplMatches = customTemplates
      .filter((t) => !t.hidden)
      .filter((t) => {
        if (!norm) return true;
        const min = findMinistryById(t.ministry, settings.customMinistries);
        return normalizeSearchText(
          `${t.title} ${t.body} ${min.name} ${min.shortName ?? ''}`
        ).includes(norm);
      })
      .slice(0, norm ? 4 : 2);
    for (const t of tplMatches) {
      const min = findMinistryById(t.ministry, settings.customMinistries);
      list.push({
        id: `tpl-${t.id ?? t.title}`,
        icon: min.icon || '🎨',
        badge: min.shortName || 'Plantilla',
        title: t.title,
        subtitle: t.body.slice(0, 90),
        scene: buildSceneFromManualText({ ...t, accentColor: t.accentColor ?? min.color }),
      });
    }

    return list.slice(0, 24);
  }, [
    open,
    query,
    bibleHits,
    activeBibleVersion,
    activeBibleStyle,
    hymnalItems,
    settings.savedYouTubeVideos,
    settings.defaultAspectFit,
    assets,
    slides,
    customTemplates,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [results.length, query]);

  if (!open) return null;

  const activateItem = (item: PaletteResult, publishNow: boolean) => {
    onPrepareScene(item.scene);
    if (publishNow) {
      onPublishScene(item.scene);
    } else {
      onNotify(`Preparado en Vista Previa: ${item.title}`);
    }
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (results.length > 0 ? (i + 1) % results.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (results.length > 0 ? (i - 1 + results.length) % results.length : 0));
      return;
    }
    if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      activateItem(results[activeIndex], e.shiftKey);
    }
  };

  return (
    <div className="cmdk-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Buscador rápido universal">
      <div className="cmdk-modal" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
        <div className="cmdk-header">
          <span style={{ fontSize: 16 }}>🔍</span>
          <input
            ref={inputRef}
            className="cmdk-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Busca himno (412), cita (Juan 3:16-18), video, PDF, diapositiva o YouTube..."
            aria-label="Buscar en toda la consola"
          />
          {query && (
            <button className="btn btn-xs btn-ghost" onClick={() => setQuery('')} title="Limpiar búsqueda">
              ✕
            </button>
          )}
          <button className="btn btn-xs" onClick={onClose} title="Cerrar (Esc)">
            Esc
          </button>
        </div>

        <div className="cmdk-list">
          {results.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '26px 14px', color: 'var(--text-muted)', fontSize: 12.5 }}>
              {searchingBible
                ? 'Buscando en Biblia...'
                : 'Sin coincidencias. Prueba escribir un número de himno (ej. 001), una cita (Juan 3:16) o el nombre de un video.'}
            </div>
          ) : (
            results.map((item, idx) => (
              <div
                key={item.id}
                className={`cmdk-item ${idx === activeIndex ? 'is-active' : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => activateItem(item, false)}
              >
                <div className="cmdk-item-main">
                  <span style={{ fontSize: 17, flexShrink: 0 }}>{item.icon}</span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="cmdk-item-title">{item.title}</div>
                    <div className="cmdk-item-sub">{item.subtitle}</div>
                  </div>
                </div>
                <div className="row" style={{ gap: 5, flexShrink: 0 }}>
                  <span className="badge">{item.badge}</span>
                  {item.soloAudio && (
                    <button
                      className="btn btn-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlaySoloAudio(item.soloAudio!);
                        onClose();
                      }}
                      title="Reproducir en Solo audio sin cambiar imagen"
                    >
                      ♫
                    </button>
                  )}
                  <button
                    className="btn btn-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      activateItem(item, false);
                    }}
                    title="Preparar en Vista Previa (Enter)"
                  >
                    👁
                  </button>
                  <button
                    className="btn btn-xs btn-primary"
                    onClick={(e) => {
                      e.stopPropagation();
                      activateItem(item, true);
                    }}
                    title="Proyectar ahora (Shift+Enter)"
                  >
                    ▶
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="cmdk-footer">
          <div className="row" style={{ gap: 10 }}>
            <span>
              <span className="cmdk-kbd">↑</span> <span className="cmdk-kbd">↓</span> Navegar
            </span>
            <span>
              <span className="cmdk-kbd">Enter</span> Vista Previa
            </span>
            <span>
              <span className="cmdk-kbd">Shift</span>+<span className="cmdk-kbd">Enter</span> Proyectar
            </span>
          </div>
          <span>{results.length} resultados</span>
        </div>
      </div>
    </div>
  );
};
