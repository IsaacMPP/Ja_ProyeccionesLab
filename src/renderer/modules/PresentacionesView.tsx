// =============================================================================
// JA PROYECCIONES LAB — Módulo Presentaciones (PRE-01, PRE-02, PRE-03)
// PDF Multipágina con Ir a página, Zoom lectura, Seguir en Programa,
// Control remoto (PageUp/PageDown opt-in) + Diapositivas 16:9
// =============================================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Asset, LiveState, MinistryId, ScenePayload, Slide, SlideElement } from '../../shared/types';
import { MINISTRY_LABELS } from '../../data/catalog';
import { BUILTIN_SLIDE_TEMPLATES } from '../../shared/slideTemplates';
import { isEditableElement } from '../../shared/utils';
import { buildAssetMediaUrl, buildSceneFromPdfPage, buildSceneFromSlide } from '../sceneBuilder';
import { PdfPageCanvas } from '../components/PdfPageCanvas';

/**
 * Lazy-mounted low-res PDF/PowerPoint slide thumbnail (16:9) using IntersectionObserver
 * so 50+ slide decks scroll smoothly just like the Himnario grid.
 */
const LazyPdfThumb: React.FC<{
  pdfUrl: string;
  pageNumber: number;
  onNumPages?: (n: number) => void;
}> = ({ pdfUrl, pageNumber, onNumPages }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(pageNumber <= 12);

  useEffect(() => {
    if (visible) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: '180px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visible, pdfUrl, pageNumber]);

  return (
    <div
      ref={hostRef}
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#050E1B',
      }}
    >
      {visible ? (
        <PdfPageCanvas
          pdfUrl={pdfUrl}
          pageNumber={pageNumber}
          scale={0.38}
          onNumPages={pageNumber === 1 ? onNumPages : undefined}
        />
      ) : (
        <span className="mono" style={{ fontSize: 13, color: 'rgba(255, 209, 0, 0.45)', fontWeight: 700 }}>
          {String(pageNumber).padStart(2, '0')}
        </span>
      )}
    </div>
  );
};

interface Props {
  liveState: LiveState;
  assets: Asset[];
  slides: Slide[];
  onRefreshAssets: () => Promise<void>;
  onRefreshSlides?: () => Promise<void>;
  onSaveSlide: (slide: Slide) => Promise<void>;
  onDeleteSlide: (id: string) => Promise<void>;
  onPrepareScene: (scene: ScenePayload) => void;
  onPublishScene: (scene: ScenePayload) => void;
  onAddPdfPageToProgram?: (opts: { assetId: string; title: string; pageNumber: number }) => void;
  onNotify: (msg: string) => void;
}

export const PresentacionesView: React.FC<Props> = ({
  liveState,
  assets,
  slides,
  onRefreshAssets,
  onRefreshSlides,
  onSaveSlide,
  onDeleteSlide,
  onPrepareScene,
  onPublishScene,
  onAddPdfPageToProgram,
  onNotify,
}) => {
  const [tab, setTab] = useState<'pdf' | 'slides'>('pdf');
  const [pdfViewMode, setPdfViewMode] = useState<'grid' | 'reading'>('grid');
  const [importingPptx, setImportingPptx] = useState(false);

  // PDF state (PRE-02)
  const pdfAssets = useMemo(
    () => assets.filter((a) => a.mediaType === 'pdf' && a.status === 'available'),
    [assets]
  );
  const [selectedPdfId, setSelectedPdfId] = useState<string>(pdfAssets[0]?.id ?? '');
  const [pdfNumPages, setPdfNumPages] = useState<number>(1);
  const [selectedPage, setSelectedPage] = useState<number>(1);
  const [goToPageInput, setGoToPageInput] = useState<string>('1');
  const [readingZoom, setReadingZoom] = useState<number>(1.3);
  const [followPdfLive, setFollowPdfLive] = useState<boolean>(false);
  const [followSlidesLive, setFollowSlidesLive] = useState<boolean>(false);
  // Enabled by default so wireless presentation clickers (Logitech/Targus) & arrow keys work right away!
  const [remoteClickersEnabled, setRemoteClickersEnabled] = useState<boolean>(true);
  const [hasProjectedPdf, setHasProjectedPdf] = useState<boolean>(false);

  const selectedPdf = pdfAssets.find((a) => a.id === selectedPdfId) ?? pdfAssets[0] ?? null;
  const selectedPdfUrl = selectedPdf ? buildAssetMediaUrl(selectedPdf.id) : '';
  const inspectedOutput = liveState.outputs.find((o) => o.id === liveState.inspectedOutputId);
  const livePdfPage =
    inspectedOutput?.scene?.type === 'pdf-page' &&
    inspectedOutput.scene.assetId === selectedPdf?.id
      ? inspectedOutput.scene.pdfPage?.pageNumber ?? null
      : null;

  // Slide designer state (with club filter & background image picker)
  const [editingSlide, setEditingSlide] = useState<Slide | null>(slides[0] ?? null);
  const [slideClubFilter, setSlideClubFilter] = useState<MinistryId | 'all'>('all');
  const filteredSlides = useMemo(
    () =>
      slideClubFilter === 'all'
        ? slides
        : slides.filter((s) => (s.ministry ?? 'general') === slideClubFilter),
    [slides, slideClubFilter]
  );

  const navigatePdfPage = useCallback(
    (nextPage: number, forcePublish = false) => {
      if (!selectedPdf) return;
      const clamped = Math.max(1, Math.min(pdfNumPages, nextPage));
      setSelectedPage(clamped);
      setGoToPageInput(String(clamped));
      const scene = buildSceneFromPdfPage({
        assetId: selectedPdf.id,
        title: selectedPdf.displayName,
        pageNumber: clamped,
        totalPages: pdfNumPages,
      });
      if (forcePublish || followPdfLive) {
        onPublishScene(scene);
        setHasProjectedPdf(true);
        if (forcePublish && !liveState.outputsLocked) {
          // Auto-arm follow mode once user projects a page so the next clicker/arrow press advances live!
          setFollowPdfLive(true);
        }
      } else {
        onPrepareScene(scene);
      }
    },
    [selectedPdf, pdfNumPages, followPdfLive, liveState.outputsLocked, onPublishScene, onPrepareScene]
  );

  // Sync UI selection if live PDF page was stepped from the projection window or another module via clicker
  useEffect(() => {
    if (livePdfPage && livePdfPage !== selectedPage) {
      setSelectedPage(livePdfPage);
      setGoToPageInput(String(livePdfPage));
      setHasProjectedPdf(true);
      setFollowPdfLive(true);
    }
  }, [livePdfPage]);

  // Keep active page row scrolled into view when advancing with clicker or arrows
  useEffect(() => {
    const activeRow = document.querySelector(`[data-pdf-page="${selectedPage}"]`);
    if (activeRow instanceof HTMLElement) {
      activeRow.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedPage, tab]);

  const navigateSlideIndex = useCallback(
    (nextIndex: number, forcePublish = false) => {
      if (filteredSlides.length === 0) return;
      const clamped = Math.max(0, Math.min(filteredSlides.length - 1, nextIndex));
      const target = filteredSlides[clamped];
      if (!target) return;
      setEditingSlide(target);
      const scene = buildSceneFromSlide(target);
      if (forcePublish || followSlidesLive) {
        onPublishScene(scene);
        if (forcePublish && !liveState.outputsLocked) setFollowSlidesLive(true);
      } else {
        onPrepareScene(scene);
      }
    },
    [filteredSlides, followSlidesLive, liveState.outputsLocked, onPublishScene, onPrepareScene]
  );

  // Full Wireless Clicker (PageUp/PageDown/B/.) & Arrow Keys support for BOTH PowerPoint/PDF and 16:9 Slides!
  useEffect(() => {
    if (!remoteClickersEnabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (isEditableElement(document.activeElement)) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      // Presenter black-screen button (Logitech R400/R500/R800 sends 'b' or '.')
      if ((e.key === 'b' || e.key === 'B' || e.key === '.') && liveState.inspectedOutputId) {
        e.preventDefault();
        void window.jaProyecciones.setOutputAction(liveState.inspectedOutputId, {
          type: 'toggle-black',
        });
        return;
      }

      const isNext =
        e.key === 'PageDown' || e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ';
      const isPrev = e.key === 'PageUp' || e.key === 'ArrowLeft' || e.key === 'ArrowUp';
      const isFirst = e.key === 'Home';
      const isLast = e.key === 'End';
      if (!isNext && !isPrev && !isFirst && !isLast) return;

      if (tab === 'pdf' && selectedPdf) {
        e.preventDefault();
        if (isNext) navigatePdfPage(selectedPage + 1);
        else if (isPrev) navigatePdfPage(selectedPage - 1);
        else if (isFirst) navigatePdfPage(1);
        else if (isLast) navigatePdfPage(pdfNumPages);
      } else if (tab === 'slides' && filteredSlides.length > 0) {
        e.preventDefault();
        const curIdx = editingSlide
          ? Math.max(0, filteredSlides.findIndex((s) => s.id === editingSlide.id))
          : 0;
        if (isNext) navigateSlideIndex(curIdx + 1);
        else if (isPrev) navigateSlideIndex(curIdx - 1);
        else if (isFirst) navigateSlideIndex(0);
        else if (isLast) navigateSlideIndex(filteredSlides.length - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    tab,
    remoteClickersEnabled,
    selectedPdf,
    selectedPage,
    pdfNumPages,
    navigatePdfPage,
    filteredSlides,
    editingSlide,
    navigateSlideIndex,
    liveState.inspectedOutputId,
  ]);

  const handleImportPdf = async () => {
    const added = await window.jaProyecciones.importMediaFiles({
      mode: 'link',
      category: 'documentos',
    });
    if (added.length > 0) {
      await onRefreshAssets();
      const pdf = added.find((a) => a.mediaType === 'pdf');
      if (pdf) {
        setSelectedPdfId(pdf.id);
        setSelectedPage(1);
        setGoToPageInput('1');
        setFollowPdfLive(false);
        onNotify(`PDF «${pdf.displayName}» vinculado.`);
      } else {
        onNotify('Para archivos PowerPoint (.pptx / .ppt), usa el botón «+ PowerPoint».');
      }
    }
  };

  const handleImportPowerPoint = async () => {
    setImportingPptx(true);
    try {
      const res = await window.jaProyecciones.importPowerPointFile();
      if (res.canceled) return;
      if (res.error) {
        onNotify(`Error al importar PowerPoint: ${res.error}`);
        return;
      }
      await onRefreshAssets();
      if (onRefreshSlides) await onRefreshSlides();

      if (res.pdfAsset) {
        setTab('pdf');
        setSelectedPdfId(res.pdfAsset.id);
        setSelectedPage(1);
        setGoToPageInput('1');
        setFollowPdfLive(false);
        onPrepareScene(
          buildSceneFromPdfPage({
            assetId: res.pdfAsset.id,
            title: res.pdfAsset.displayName,
            pageNumber: 1,
            totalPages: 1,
          })
        );
        onNotify(res.note ?? `PowerPoint «${res.pdfAsset.displayName}» listo para proyectar.`);
      } else if (res.slides && res.slides.length > 0) {
        setTab('slides');
        setEditingSlide(res.slides[0]);
        onPrepareScene(buildSceneFromSlide(res.slides[0]));
        onNotify(
          res.note ?? `PowerPoint importado (${res.slides.length} diapositivas en Diapositivas 16:9).`
        );
      }
    } finally {
      setImportingPptx(false);
    }
  };

  const handleRemoveSelectedPdf = async () => {
    if (!selectedPdf) return;
    await window.jaProyecciones.deleteAsset(selectedPdf.id);
    await onRefreshAssets();
    setSelectedPdfId('');
    setSelectedPage(1);
    setGoToPageInput('1');
    setFollowPdfLive(false);
    onNotify(`«${selectedPdf.displayName}» quitado de Presentaciones (no borra el archivo original).`);
  };

  const handleCreateSlideFromTemplate = async (tplIndex: number) => {
    const tpl = BUILTIN_SLIDE_TEMPLATES[tplIndex];
    if (!tpl) return;
    const now = new Date().toISOString();
    const slide: Slide = {
      ...tpl,
      id: `slide-${Date.now()}`,
      isTemplate: false,
      elements: tpl.elements.map((el, i) => ({ ...el, id: `el-${Date.now()}-${i}` })),
      updatedAt: now,
    };
    await onSaveSlide(slide);
    setEditingSlide(slide);
    onNotify(`Diapositiva «${slide.title}» creada.`);
  };

  const updateSlideElement = (elId: string, patch: Partial<SlideElement>) => {
    if (!editingSlide) return;
    setEditingSlide({
      ...editingSlide,
      elements: editingSlide.elements.map((e) => (e.id === elId ? { ...e, ...patch } : e)),
    });
  };

  return (
    <div className="module-shell">
      {/* FIXED COMPACT STICKY BAR (Style Himnario / FreeShow — maximum room for slide thumbnails!) */}
      <div className="module-sticky-bar">
        <div className="between" style={{ flexWrap: 'wrap', gap: 6 }}>
          <div className="segmented">
            <button
              className={`segmented-btn ${tab === 'pdf' ? 'active' : ''}`}
              onClick={() => setTab('pdf')}
            >
              PowerPoint / PDF ({pdfAssets.length})
            </button>
            <button
              className={`segmented-btn ${tab === 'slides' ? 'active' : ''}`}
              onClick={() => setTab('slides')}
            >
              Diapositivas 16:9 ({slides.length})
            </button>
          </div>

          {tab === 'pdf' && (
            <div className="row-wrap" style={{ flex: 1, minWidth: 220, justifyContent: 'flex-end', gap: 5 }}>
              <select
                className="select"
                style={{ flex: 1, maxWidth: 360, minWidth: 140, padding: '4px 8px', fontSize: 12 }}
                value={selectedPdf?.id ?? ''}
                onChange={(e) => {
                  setSelectedPdfId(e.target.value);
                  setSelectedPage(1);
                  setPdfNumPages(1);
                  setGoToPageInput('1');
                  setFollowPdfLive(false);
                }}
              >
                {pdfAssets.length === 0 && <option value="">— Sin PowerPoint ni PDF —</option>}
                {pdfAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.displayName}
                  </option>
                ))}
              </select>
              <button
                className="btn btn-xs btn-primary"
                disabled={importingPptx}
                onClick={() => void handleImportPowerPoint()}
                title="Importar presentación PowerPoint (.pptx, .ppt, .ppsx, .odp)"
              >
                {importingPptx ? '⏳ Convirtiendo...' : '+ PowerPoint'}
              </button>
              <button className="btn btn-xs" onClick={() => void handleImportPdf()}>
                + PDF
              </button>
              {selectedPdf && (
                <button
                  className="btn btn-xs btn-ghost"
                  style={{ color: '#FCA5A5' }}
                  onClick={() => void handleRemoveSelectedPdf()}
                  title="Quitar esta presentación de la lista (no borra tu archivo)"
                >
                  ✕
                </button>
              )}
            </div>
          )}
        </div>

        {/* Compact Fixed Controls Row for active PowerPoint / PDF */}
        {tab === 'pdf' && selectedPdf && (
          <div className="between" style={{ flexWrap: 'wrap', gap: 6 }}>
            <div className="row-wrap" style={{ gap: 5 }}>
              <button
                className="btn btn-xs"
                disabled={selectedPage <= 1}
                onClick={() => navigatePdfPage(selectedPage - 1)}
                title="Diapositiva anterior (← / RePág)"
              >
                ←
              </button>
              <form
                className="row"
                style={{ gap: 3 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = Number(goToPageInput);
                  if (!Number.isInteger(n) || n < 1 || n > pdfNumPages) {
                    onNotify(`Ingresa un número de página válido entre 1 y ${pdfNumPages}.`);
                    return;
                  }
                  navigatePdfPage(n, false);
                }}
              >
                <input
                  className="input"
                  style={{ width: 44, padding: '2px 5px', textAlign: 'center', fontSize: 11.5 }}
                  value={goToPageInput}
                  onChange={(e) => setGoToPageInput(e.target.value)}
                  aria-label="Ir a página"
                />
                <span className="muted mono" style={{ fontSize: 11 }}>/ {pdfNumPages}</span>
                <button type="submit" className="btn btn-xs">Ir</button>
              </form>
              <button
                className="btn btn-xs"
                disabled={selectedPage >= pdfNumPages}
                onClick={() => navigatePdfPage(selectedPage + 1)}
                title="Diapositiva siguiente (→ / AvPág)"
              >
                →
              </button>
              <button
                className="btn btn-xs btn-primary"
                onClick={() => navigatePdfPage(selectedPage, true)}
                title="Proyectar diapositiva seleccionada y activar seguimiento"
              >
                ▶ Proyectar #{selectedPage}
              </button>
              {onAddPdfPageToProgram && (
                <button
                  className="btn btn-xs"
                  onClick={() =>
                    onAddPdfPageToProgram({
                      assetId: selectedPdf.id,
                      title: `${selectedPdf.displayName} (pág. ${selectedPage})`,
                      pageNumber: selectedPage,
                    })
                  }
                  title="Agregar esta diapositiva al Programa de culto"
                >
                  + Prog
                </button>
              )}
            </div>

            <div className="row-wrap" style={{ gap: 6 }}>
              <button
                className={`btn btn-xs ${followPdfLive ? 'btn-live' : ''}`}
                disabled={!hasProjectedPdf || liveState.outputsLocked}
                onClick={() => setFollowPdfLive((v) => !v)}
                title={
                  !hasProjectedPdf
                    ? 'Proyecta una página primero para activar seguimiento en vivo'
                    : 'Al cambiar con mando, flechas o clic se proyecta al instante'
                }
              >
                {followPdfLive ? '● Seguir: ON' : 'Seguir: OFF'}
              </button>
              <label
                className="row"
                style={{ fontSize: 11, cursor: 'pointer', gap: 4 }}
                title="Presentador inalámbrico (RePág/AvPág, B Negro) y flechas del teclado (← → ↑ ↓)"
              >
                <input
                  type="checkbox"
                  checked={remoteClickersEnabled}
                  onChange={(e) => setRemoteClickersEnabled(e.target.checked)}
                />
                🎮 Mando/Flechas
              </label>

              {pdfViewMode === 'reading' && (
                <div className="row" style={{ gap: 4, fontSize: 11 }}>
                  <span className="muted">{Math.round(readingZoom * 100)}%</span>
                  <input
                    type="range"
                    className="range-slider"
                    style={{ width: 68 }}
                    min={0.8}
                    max={2.4}
                    step={0.1}
                    value={readingZoom}
                    onChange={(e) => setReadingZoom(Number(e.target.value))}
                  />
                </div>
              )}

              <div className="segmented" style={{ padding: 1 }}>
                <button
                  className={`segmented-btn ${pdfViewMode === 'grid' ? 'active' : ''}`}
                  style={{ padding: '2px 8px', fontSize: 11 }}
                  onClick={() => setPdfViewMode('grid')}
                  title="Vista en cuadrícula de miniaturas (estilo Himnario)"
                >
                  ⊞ Cuadrícula
                </button>
                <button
                  className={`segmented-btn ${pdfViewMode === 'reading' ? 'active' : ''}`}
                  style={{ padding: '2px 8px', fontSize: 11 }}
                  onClick={() => setPdfViewMode('reading')}
                  title="Vista de lectura ampliada con zoom"
                >
                  ◫ Lectura
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* SCROLLABLE SLIDES GRID OR READING VIEW */}
      <div className="module-scroll-area">
      {tab === 'pdf' ? (
        !selectedPdf ? (
          <div className="panel" style={{ textAlign: 'center', padding: 28 }}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Sin presentaciones PowerPoint ni PDF cargadas</div>
            <p className="muted" style={{ margin: '0 0 12px', fontSize: 12 }}>
              Usa «+ PowerPoint» para cargar archivos .pptx / .ppt o «+ PDF» para vincular un PDF. Todas sus diapositivas aparecerán en cuadrícula 16:9 listas para proyectar con clic, flechas o mando a distancia.
            </p>
            <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
              <button
                className="btn btn-sm btn-primary"
                disabled={importingPptx}
                onClick={() => void handleImportPowerPoint()}
              >
                {importingPptx ? '⏳ Convirtiendo...' : '+ Importar PowerPoint (.pptx / .ppt)'}
              </button>
              <button className="btn btn-sm" onClick={() => void handleImportPdf()}>
                + Vincular PDF
              </button>
            </div>
          </div>
        ) : pdfViewMode === 'grid' ? (
          <div className="media-grid">
            {Array.from({ length: pdfNumPages }, (_, idx) => idx + 1).map((pageNo) => {
              const isLive = livePdfPage === pageNo;
              const isPrepared = selectedPage === pageNo;
              return (
                <div
                  key={`${selectedPdf.id}-p${pageNo}`}
                  data-pdf-page={pageNo}
                  className={`media-card ${isPrepared ? 'selected' : ''}`}
                  style={
                    isLive
                      ? {
                          borderColor: 'var(--accent-live)',
                          boxShadow: '0 0 0 1.5px rgba(34, 197, 94, 0.5)',
                        }
                      : undefined
                  }
                >
                  <div
                    className="media-thumb"
                    onClick={() => navigatePdfPage(pageNo, false)}
                    onDoubleClick={() => navigatePdfPage(pageNo, true)}
                    title="Clic: Previa (o proyectar si Seguir: ON) · Doble clic: Proyectar ahora"
                  >
                    <LazyPdfThumb
                      pdfUrl={selectedPdfUrl}
                      pageNumber={pageNo}
                      onNumPages={pageNo === 1 ? setPdfNumPages : undefined}
                    />
                    <span className="media-thumb-badge">{String(pageNo).padStart(2, '0')}</span>
                    {isLive && (
                      <span
                        className="badge badge-live"
                        style={{ position: 'absolute', top: 5, right: 5, fontSize: 9.5, fontWeight: 800 }}
                      >
                        EN VIVO
                      </span>
                    )}
                  </div>
                  <div className="media-card-body" style={{ padding: '5px 7px', gap: 4 }}>
                    <div className="between" style={{ gap: 4 }}>
                      <span style={{ fontSize: 11.5, fontWeight: 700 }}>Diapositiva {pageNo}</span>
                      <div className="row" style={{ gap: 3 }}>
                        <button
                          className="btn btn-xs btn-primary"
                          onClick={() => navigatePdfPage(pageNo, true)}
                          title="Proyectar esta diapositiva ahora"
                        >
                          ▶
                        </button>
                        {onAddPdfPageToProgram && (
                          <button
                            className="btn btn-xs"
                            onClick={() =>
                              onAddPdfPageToProgram({
                                assetId: selectedPdf.id,
                                title: `${selectedPdf.displayName} (pág. ${pageNo})`,
                                pageNumber: pageNo,
                              })
                            }
                            title="Agregar al Programa de culto"
                          >
                            + Prog
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="split-pane">
            <div className="panel col" style={{ maxHeight: 460, overflowY: 'auto' }}>
              <strong>Diapositivas ({pdfNumPages})</strong>
              {Array.from({ length: pdfNumPages }, (_, idx) => idx + 1).map((pageNo) => {
                const isLive = livePdfPage === pageNo;
                const isPrepared = selectedPage === pageNo;
                return (
                  <div
                    key={pageNo}
                    data-pdf-page={pageNo}
                    className={`queue-cue-row ${isPrepared ? 'is-selected' : ''} ${isLive ? 'is-live' : ''}`}
                    onClick={() => navigatePdfPage(pageNo, false)}
                  >
                    <span>
                      Diapositiva {pageNo}{' '}
                      {isLive && <span className="badge badge-live">En vivo</span>}
                    </span>
                    <button
                      className="btn btn-xs btn-primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigatePdfPage(pageNo, true);
                      }}
                    >
                      ▶
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="panel" style={{ minHeight: 420, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ flex: 1, background: '#050E1B', borderRadius: 6, overflow: 'auto', minHeight: 360 }}>
                <PdfPageCanvas
                  pdfUrl={selectedPdfUrl}
                  pageNumber={selectedPage}
                  scale={readingZoom}
                  onNumPages={setPdfNumPages}
                />
              </div>
            </div>
          </div>
        )
      ) : (
        /* 16:9 Slide Designer */
        <div className="split-pane">
          <div className="panel col">
            <strong>Plantillas 16:9</strong>
            <div className="row-wrap" style={{ gap: 4 }}>
              {BUILTIN_SLIDE_TEMPLATES.map((tpl, idx) => (
                <button
                  key={tpl.id}
                  className="btn btn-xs"
                  onClick={() => void handleCreateSlideFromTemplate(idx)}
                >
                  + {tpl.title}
                </button>
              ))}
            </div>
            <hr style={{ border: 'none', borderTop: '1px solid var(--border-subtle)', width: '100%' }} />
            <strong>Mis diapositivas ({filteredSlides.length})</strong>
            <select
              className="select"
              value={slideClubFilter}
              onChange={(e) => setSlideClubFilter(e.target.value as MinistryId | 'all')}
            >
              <option value="all">Todos los clubes</option>
              <option value="general">General / Culto</option>
              <option value="aventureros">Aventureros</option>
              <option value="conquistadores">Conquistadores</option>
              <option value="gm">Guías Mayores</option>
              <option value="ja">JA / Líderes Juveniles</option>
            </select>
            {filteredSlides.map((s) => (
              <div
                key={s.id}
                className={`queue-cue-row ${editingSlide?.id === s.id ? 'is-selected' : ''}`}
                onClick={() => {
                  setEditingSlide(s);
                  onPrepareScene(buildSceneFromSlide(s));
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {s.title}
                  </div>
                  <div className="muted" style={{ fontSize: 10 }}>
                    {MINISTRY_LABELS[s.ministry ?? 'general']}
                  </div>
                </div>
                <button
                  className="btn btn-xs btn-danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    void onDeleteSlide(s.id);
                    if (editingSlide?.id === s.id) setEditingSlide(null);
                  }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <div className="panel col">
            {!editingSlide ? (
              <div className="muted" style={{ padding: 20, textAlign: 'center' }}>
                Selecciona una diapositiva o crea una desde las plantillas 16:9 a la izquierda.
              </div>
            ) : (
              <>
                <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <input
                    className="input"
                    style={{ flex: 1, minWidth: 180, fontWeight: 700 }}
                    value={editingSlide.title}
                    onChange={(e) => setEditingSlide({ ...editingSlide, title: e.target.value })}
                  />
                  <select
                    className="select"
                    value={editingSlide.ministry ?? 'general'}
                    onChange={(e) =>
                      setEditingSlide({ ...editingSlide, ministry: e.target.value as MinistryId })
                    }
                    title="Organizar por club"
                  >
                    <option value="general">General / Culto</option>
                    <option value="aventureros">Aventureros</option>
                    <option value="conquistadores">Conquistadores</option>
                    <option value="gm">Guías Mayores</option>
                    <option value="ja">JA / Líderes Juveniles</option>
                  </select>
                  <div className="row-wrap" style={{ gap: 6 }}>
                    <input
                      type="color"
                      value={editingSlide.backgroundColor}
                      onChange={(e) =>
                        setEditingSlide({ ...editingSlide, backgroundColor: e.target.value })
                      }
                      title="Color de fondo"
                    />
                    <button
                      className="btn btn-sm"
                      onClick={async () => {
                        const picked = await window.jaProyecciones.pickBackgroundImageFile();
                        if (!picked) return;
                        await onRefreshAssets();
                        const next = {
                          ...editingSlide,
                          backgroundAssetId: picked.id,
                          backgroundMediaType: (picked.mediaType === 'video' ? 'video' : 'image') as 'image' | 'video',
                          backgroundOverlayOpacity: 0.35,
                        };
                        setEditingSlide(next);
                        onPrepareScene(buildSceneFromSlide(next));
                        onNotify(`${picked.mediaType === 'video' ? 'Video' : 'Imagen'} de fondo «${picked.displayName}» aplicado.`);
                      }}
                    >
                      🖼 Imagen de fondo
                    </button>
                    {editingSlide.backgroundAssetId && (
                      <button
                        className="btn btn-xs btn-danger"
                        onClick={() => {
                          const next = {
                            ...editingSlide,
                            backgroundAssetId: undefined,
                            backgroundMediaType: undefined,
                          };
                          setEditingSlide(next);
                          onPrepareScene(buildSceneFromSlide(next));
                        }}
                      >
                        Quitar fondo
                      </button>
                    )}
                    <button
                      className="btn btn-sm"
                      onClick={() => {
                        const nextEl: SlideElement = {
                          id: `el-${Date.now()}`,
                          type: 'text',
                          x: 10,
                          y: 40,
                          width: 80,
                          height: 20,
                          text: 'Nuevo texto',
                          fontSize: 3.4,
                          fontWeight: 'bold',
                          color: '#F5F7FA',
                          textAlign: 'center',
                          zIndex: editingSlide.elements.length + 1,
                        };
                        setEditingSlide({
                          ...editingSlide,
                          elements: [...editingSlide.elements, nextEl],
                        });
                      }}
                    >
                      + Texto
                    </button>
                    <button
                      className="btn btn-sm"
                      onClick={async () => {
                        await onSaveSlide({ ...editingSlide, updatedAt: new Date().toISOString() });
                        onPrepareScene(buildSceneFromSlide(editingSlide));
                        onNotify('Diapositiva guardada y cargada en Vista Previa.');
                      }}
                    >
                      Guardar
                    </button>
                    <button
                      className={`btn btn-xs ${followSlidesLive ? 'btn-live' : ''}`}
                      disabled={liveState.outputsLocked}
                      onClick={() => setFollowSlidesLive((v) => !v)}
                      title="Si está ON, cambiar diapositiva con mando o flechas proyecta en vivo"
                    >
                      {followSlidesLive ? '● Seguir en vivo: ON' : 'Seguir en vivo: OFF'}
                    </button>
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={async () => {
                        await onSaveSlide({ ...editingSlide, updatedAt: new Date().toISOString() });
                        onPublishScene(buildSceneFromSlide(editingSlide));
                        if (!liveState.outputsLocked) setFollowSlidesLive(true);
                      }}
                    >
                      ▶ Proyectar
                    </button>
                  </div>
                </div>

                <div className="col" style={{ gap: 8 }}>
                  {editingSlide.elements
                    .filter((el) => el.type === 'text')
                    .map((el, i) => (
                      <div key={el.id} className="queue-block-card">
                        <div className="between">
                          <span style={{ fontSize: 11, fontWeight: 700 }}>Bloque de texto #{i + 1}</span>
                          <div className="row" style={{ gap: 6 }}>
                            <input
                              type="number"
                              className="input"
                              style={{ width: 64, padding: '3px 6px' }}
                              step={0.2}
                              min={1.2}
                              max={8}
                              value={el.fontSize ?? 3}
                              onChange={(e) =>
                                updateSlideElement(el.id, { fontSize: Number(e.target.value) })
                              }
                              title="Tamaño (cqw)"
                            />
                            <input
                              type="color"
                              value={el.color ?? '#FFFFFF'}
                              onChange={(e) => updateSlideElement(el.id, { color: e.target.value })}
                            />
                            <button
                              className="btn btn-xs btn-danger"
                              onClick={() =>
                                setEditingSlide({
                                  ...editingSlide,
                                  elements: editingSlide.elements.filter((x) => x.id !== el.id),
                                })
                              }
                            >
                              Quitar
                            </button>
                          </div>
                        </div>
                        <textarea
                          className="textarea"
                          rows={2}
                          value={el.text ?? ''}
                          onChange={(e) => updateSlideElement(el.id, { text: e.target.value })}
                        />
                      </div>
                    ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
