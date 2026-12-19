// =============================================================================
// JA PROYECCIONES LAB — Root Console Shell (Sección 2.1 Gemini Layout)
// =============================================================================

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Asset,
  BibleStyleConfig,
  BibleVersion,
  Candidate,
  Cue,
  FolderScanDiagnostic,
  HymnalMediaItem,
  LiveState,
  ManualTextSlideData,
  MinistryId,
  MinistrySection,
  ModuleId,
  OperationProgress,
  Playlist,
  PlaylistEntry,
  Program,
  RemoteControlStatus,
  ScenePayload,
  Settings,
  Slide,
  Song,
} from '../shared/types';
import { createDefaultSettings, isEditableElement } from '../shared/utils';
import { matchesShortcut } from '../shared/shortcuts';
import {
  getPinnedMinistries,
  normalizeMinistryId,
  resolveMinistries,
  upsertMinistry,
} from '../shared/ministries';
import { buildAssetMediaUrl, buildHymnalMediaUrl, buildSceneFromCue } from './sceneBuilder';
import type { DragItemPayload } from './dragPayload';
import { MonitorsAndOutputsBar, type StageSizePreset } from './components/MonitorsAndOutputsBar';
import { SideQueuePanel } from './components/SideQueuePanel';
import { SoloAudioController } from './components/SoloAudioController';
import { SoloAudioFooterBar } from './components/SoloAudioFooterBar';

// Eagerly loaded default boot module (Biblia)
import { BibliaView } from './modules/BibliaView';

// Lazy-loaded modules & modals — cuts initial JS parse time & keeps pdfjs-dist out of boot RAM
const HimnarioView = React.lazy(() =>
  import('./modules/HimnarioView').then((m) => ({ default: m.HimnarioView }))
);
const MultimediaView = React.lazy(() =>
  import('./modules/MultimediaView').then((m) => ({ default: m.MultimediaView }))
);
const YouTubeView = React.lazy(() =>
  import('./modules/YouTubeView').then((m) => ({ default: m.YouTubeView }))
);
const PresentacionesView = React.lazy(() =>
  import('./modules/PresentacionesView').then((m) => ({ default: m.PresentacionesView }))
);
const CapturaView = React.lazy(() =>
  import('./modules/CapturaView').then((m) => ({ default: m.CapturaView }))
);
const FondosView = React.lazy(() =>
  import('./modules/FondosView').then((m) => ({ default: m.FondosView }))
);
const ListasView = React.lazy(() =>
  import('./modules/ListasView').then((m) => ({ default: m.ListasView }))
);
const IdealesView = React.lazy(() =>
  import('./modules/IdealesView').then((m) => ({ default: m.IdealesView }))
);
const PlantillasView = React.lazy(() =>
  import('./modules/PlantillasView').then((m) => ({ default: m.PlantillasView }))
);
const HonoresView = React.lazy(() =>
  import('./modules/HonoresView').then((m) => ({ default: m.HonoresView }))
);
const CeremoniasView = React.lazy(() =>
  import('./modules/CeremoniasView').then((m) => ({ default: m.CeremoniasView }))
);
const AspirantesView = React.lazy(() =>
  import('./modules/AspirantesView').then((m) => ({ default: m.AspirantesView }))
);
const ManualView = React.lazy(() =>
  import('./modules/ManualView').then((m) => ({ default: m.ManualView }))
);
const InicioView = React.lazy(() =>
  import('./modules/InicioView').then((m) => ({ default: m.InicioView }))
);
const ConfiguracionView = React.lazy(() =>
  import('./modules/ConfiguracionView').then((m) => ({ default: m.ConfiguracionView }))
);
const MinistryWorkspaceView = React.lazy(() =>
  import('./modules/MinistryWorkspaceView').then((m) => ({ default: m.MinistryWorkspaceView }))
);
const RemoteControlPanel = React.lazy(() =>
  import('./components/RemoteControlPanel').then((m) => ({ default: m.RemoteControlPanel }))
);
const CommandPalette = React.lazy(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);
const MinistryManagerModal = React.lazy(() =>
  import('./components/MinistryManagerModal').then((m) => ({ default: m.MinistryManagerModal }))
);
import jaLogoOficial from './assets/ja-logo-oficial.png';

// Single clean non-redundant sidebar navigation (Plantillas & Ideales de Clubes separated!)
const LIVE_MODULES: { id: ModuleId; label: string; icon: string }[] = [
  { id: 'biblia', label: 'Biblia', icon: '📖' },
  { id: 'himnario', label: 'Himnario', icon: '🎵' },
  { id: 'multimedia', label: 'Multimedia', icon: '🎬' },
  { id: 'plantillas', label: 'Plantillas', icon: '🎨' },
  { id: 'ideales', label: 'Clubes y Ministerios', icon: '⚜' },
  { id: 'presentaciones', label: 'Presentaciones', icon: '🖥' },
  { id: 'youtube', label: 'YouTube', icon: '▶' },
];

const TOOLS_MODULES: { id: ModuleId; label: string; icon: string }[] = [
  { id: 'fondos', label: 'Fondos y logos', icon: '🖼' },
  { id: 'captura', label: 'Captura', icon: '📷' },
  { id: 'listas', label: 'Listas musicales', icon: '☰' },
];

const YOUTH_MODULES: { id: ModuleId; label: string; icon: string }[] = [
  { id: 'honores', label: 'Honores', icon: '🚩' },
  { id: 'ceremonias', label: 'Ceremonias y Programas', icon: '🎖' },
  { id: 'aspirantes', label: 'Aspirantes', icon: '👥' },
  { id: 'manual', label: 'Manual UMSE', icon: '📘' },
];

const STICKY_SHELL_MODULES = new Set<ModuleId>([
  'biblia',
  'himnario',
  'multimedia',
  'plantillas',
  'ideales',
  'youtube',
  'fondos',
  'presentaciones',
  'captura',
  'manual',
  'configuracion',
]);

function computeInitialStageHeight(): number {
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const minH = vh <= 820 ? 184 : 222;
  const maxH = vh <= 820 ? Math.max(210, Math.round(vh * 0.36)) : 520;
  try {
    const saved = Number(localStorage.getItem('ja-stage-height'));
    if (Number.isFinite(saved) && saved >= minH && saved <= maxH) return saved;
  } catch {
    // ignore
  }
  if (vh <= 820) {
    return Math.min(205, Math.max(184, Math.round(vh * 0.28)));
  }
  return Math.min(340, Math.max(240, Math.round(vh * 0.34)));
}

function loadInitialZoom(): number {
  try {
    const saved = Number(localStorage.getItem('ja-ui-zoom'));
    if (Number.isFinite(saved) && saved >= 80 && saved <= 115) return saved;
  } catch {
    // ignore
  }
  return 100;
}

export const App: React.FC = () => {
  const [activeModule, setActiveModule] = useState<ModuleId>('himnario');
  const [liveGroupOpen, setLiveGroupOpen] = useState(true);
  const [toolsGroupOpen, setToolsGroupOpen] = useState(true);
  const [youthGroupOpen, setYouthGroupOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1020 : false
  );
  const [queueCollapsed, setQueueCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 960 : false
  );
  // Keep Multipantalla visible by default so projection controls NEVER vanish on resize
  const [multipantallaPinned, setMultipantallaPinned] = useState<boolean>(true);
  const [multipantallaDrawerOpen, setMultipantallaDrawerOpen] = useState(false);
  const [stageHeight, setStageHeight] = useState<number>(computeInitialStageHeight);
  const [uiZoom, setUiZoom] = useState<number>(loadInitialZoom);
  const [queueTab, setQueueTab] = useState<'programa' | 'lista'>('programa');
  const [plantillasTab, setPlantillasTab] = useState<'culto' | 'ideales-umse'>('culto');
  const [plantillasMinistry, setPlantillasMinistry] = useState<MinistryId | 'all'>('all');
  const [activePinnedMinistryId, setActivePinnedMinistryId] = useState<string | null>(null);
  const [ministryManagerOpen, setMinistryManagerOpen] = useState(false);
  const [manualPage, setManualPage] = useState(1);
  const [toast, setToast] = useState<string | null>(null);
  const [osFileDragActive, setOsFileDragActive] = useState(false);
  const osDragDepthRef = useRef(0);

  const [appInfo, setAppInfo] = useState<{
    version: string;
    appId: string;
    platform: string;
    userDataPath: string;
    isPortable: boolean;
    portableDataRoot: string;
    customIconUrl: string | null;
    manualPdfAvailable: boolean;
    manualPdfUrl: string | null;
    recoveredFromSession: boolean;
  } | null>(null);

  const [settings, setSettings] = useState<Settings>(createDefaultSettings(''));
  const [liveState, setLiveState] = useState<LiveState | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [hymnalItems, setHymnalItems] = useState<HymnalMediaItem[]>([]);
  const [diagnostics, setDiagnostics] = useState<FolderScanDiagnostic[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [slides, setSlides] = useState<Slide[]>([]);
  const [songs, setSongs] = useState<Song[]>([]);
  const [bibleVersions, setBibleVersions] = useState<BibleVersion[]>([]);
  const [bibleStyles, setBibleStyles] = useState<BibleStyleConfig[]>([]);
  const [customTemplates, setCustomTemplates] = useState<ManualTextSlideData[]>([]);
  const [opProgress, setOpProgress] = useState<OperationProgress | null>(null);
  const [remoteStatus, setRemoteStatus] = useState<RemoteControlStatus | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [soloFadeOutSeq, setSoloFadeOutSeq] = useState(0);
  const [remoteModalOpen, setRemoteModalOpen] = useState(false);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const loadAll = useCallback(async () => {
    const [
      info,
      stg,
      ls,
      asList,
      hymnList,
      diagList,
      progList,
      plList,
      candList,
      slList,
      songList,
      bVers,
      bStyles,
      cTpls,
    ] = await Promise.all([
      window.jaProyecciones.getAppInfo(),
      window.jaProyecciones.getSettings(),
      window.jaProyecciones.getLiveState(),
      window.jaProyecciones.listAssets(),
      window.jaProyecciones.listHymnalItems(),
      window.jaProyecciones.getScanDiagnostics(),
      window.jaProyecciones.listPrograms(),
      window.jaProyecciones.listPlaylists(),
      window.jaProyecciones.listCandidates(),
      window.jaProyecciones.listSlides(),
      window.jaProyecciones.listSongs(),
      window.jaProyecciones.listBibleVersions(),
      window.jaProyecciones.listBibleStyles(),
      window.jaProyecciones.listCustomTemplates(),
    ]);
    setAppInfo(info);
    setSettings(stg);
    setLiveState(ls);
    setAssets(asList);
    setHymnalItems(hymnList);
    setDiagnostics(diagList);
    setPrograms(progList);
    setPlaylists(plList);
    if (!activePlaylistId && plList.length > 0) setActivePlaylistId(plList[0].id);
    setCandidates(candList);
    setSlides(slList);
    setSongs(songList);
    setBibleVersions(bVers);
    setBibleStyles(bStyles);
    setCustomTemplates(cTpls);
  }, [activePlaylistId]);

  useEffect(() => {
    void loadAll();
    const unsubLive = window.jaProyecciones.onLiveStateChanged((next) => {
      setLiveState(next);
    });
    let wasActive = false;
    const unsubProg = window.jaProyecciones.onOperationProgress((prog) => {
      if (prog.active) {
        wasActive = true;
        setOpProgress(prog);
      } else {
        setOpProgress(null);
        if (wasActive) {
          wasActive = false;
          void loadAll();
        }
      }
    });
    const unsubData = window.jaProyecciones.onDataChanged(() => {
      void loadAll();
    });
    void window.jaProyecciones.getRemoteControlStatus().then(setRemoteStatus).catch(() => {});
    const unsubRemote = window.jaProyecciones.onRemoteControlStatusChanged((st) => {
      setRemoteStatus(st);
    });
    return () => {
      unsubLive();
      unsubProg();
      unsubData();
      unsubRemote();
    };
  }, [loadAll]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    (document.documentElement.style as unknown as { zoom?: string }).zoom = `${uiZoom}%`;
    document.documentElement.style.setProperty('--ui-zoom', String(uiZoom / 100));
    try {
      localStorage.setItem('ja-ui-zoom', String(uiZoom));
    } catch {
      // ignore
    }
  }, [uiZoom]);

  const handleChangeStageHeight = useCallback((px: number) => {
    setStageHeight(px);
    try {
      localStorage.setItem('ja-stage-height', String(px));
    } catch {
      // ignore
    }
  }, []);

  const handleApplyStagePreset = useCallback(
    (preset: StageSizePreset) => {
      const vh = window.innerHeight || 900;
      const isShort = vh <= 820;
      const target =
        preset === 'compact'
          ? isShort
            ? 188
            : 232
          : preset === 'normal'
          ? isShort
            ? Math.min(230, Math.round(vh * 0.32))
            : Math.min(315, Math.max(265, Math.round(vh * 0.33)))
          : isShort
          ? Math.min(290, Math.round(vh * 0.4))
          : Math.min(430, Math.max(345, Math.round(vh * 0.42)));
      handleChangeStageHeight(target);
    },
    [handleChangeStageHeight]
  );

  // Responsive clamping without EVER hiding projection controls automatically!
  useEffect(() => {
    const onResize = () => {
      const h = window.innerHeight;
      const minAllowed = h <= 820 ? 184 : 222;
      const maxAllowed = Math.max(minAllowed + 20, Math.round(h * (h <= 820 ? 0.42 : 0.52)));
      setStageHeight((cur) => Math.max(minAllowed, Math.min(cur, maxAllowed)));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const assetsById = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);
  const slidesById = useMemo(() => new Map(slides.map((s) => [s.id, s])), [slides]);
  const candidatesById = useMemo(() => new Map(candidates.map((c) => [c.id, c])), [candidates]);
  const songsById = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs]);
  const hymnalItemsById = useMemo(() => new Map(hymnalItems.map((h) => [h.id, h])), [hymnalItems]);

  const activeProgram = useMemo(
    () => programs.find((p) => p.id === liveState?.activeProgramId) ?? programs[0] ?? null,
    [programs, liveState?.activeProgramId]
  );

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === activePlaylistId) ?? playlists[0] ?? null,
    [playlists, activePlaylistId]
  );

  const handlePrepareScene = useCallback(
    (scene: ScenePayload, selection?: { blockId?: string; cueId?: string }) => {
      if (selection) {
        void window.jaProyecciones.setSelection({
          selectedBlockId: selection.blockId ?? null,
          selectedCueId: selection.cueId ?? null,
        });
      }
      void window.jaProyecciones.setPreviewScene(scene);
    },
    []
  );

  const handlePublishScene = useCallback(
    (scene: ScenePayload, selection?: { blockId?: string; cueId?: string }) => {
      void window.jaProyecciones
        .publishToOutputs({
          scene,
          blockId: selection?.blockId ?? null,
          cueId: selection?.cueId ?? null,
        })
        .then((next) => {
          if (next?.lastError) notify(next.lastError);
        });
    },
    [notify]
  );

  const handleStepProgramCue = useCallback(
    (direction: 'prev' | 'next') => {
      if (!activeProgram) return;
      const flat: { blockId: string; cue: Cue }[] = [];
      for (const blk of activeProgram.blocks) {
        if (!blk.enabled) continue;
        for (const cue of blk.subcues) {
          if (!cue.enabled) continue;
          flat.push({ blockId: blk.id, cue });
        }
      }
      if (flat.length === 0) return;
      const curIdx = flat.findIndex((f) => f.cue.id === liveState?.selectedCueId);
      const nextIdx =
        curIdx < 0
          ? 0
          : direction === 'next'
          ? Math.min(flat.length - 1, curIdx + 1)
          : Math.max(0, curIdx - 1);
      const picked = flat[nextIdx];
      const scene = buildSceneFromCue(picked.cue, {
        blockId: picked.blockId,
        assetsById,
        slidesById,
        candidatesById,
        songsById,
        hymnalItemsById,
        program: activeProgram,
        allCandidates: candidates.filter((c) => c.eventId === activeProgram.id),
        defaultAspectFit: settings.defaultAspectFit,
      });
      handlePrepareScene(scene, { blockId: picked.blockId, cueId: picked.cue.id });
    },
    [
      activeProgram,
      liveState?.selectedCueId,
      assetsById,
      slidesById,
      candidatesById,
      songsById,
      hymnalItemsById,
      candidates,
      settings.defaultAspectFit,
      handlePrepareScene,
    ]
  );

  const handleBlackAllOutputs = useCallback(async () => {
    if (!liveState) return;
    const targets = liveState.outputs.filter((o) => o.role !== 'operator');
    if (targets.length === 0) return;
    const allBlack = targets.every((o) => o.isBlack);
    for (const out of targets) {
      if (out.isBlack === allBlack) {
        await window.jaProyecciones.setOutputAction(out.id, { type: 'toggle-black' });
      }
    }
    notify(allBlack ? 'Pantalla negra desactivada en todas las salidas.' : 'NEGRO activado en TODAS las pantallas.');
  }, [liveState, notify]);

  // Protected Global Shortcuts — wired to user-configurable settings.shortcuts + Ctrl+K + Shift+F10!
  // (T29: NEVER trigger single-key shortcuts while editing input/textarea/select/slider!)
  useEffect(() => {
    const sc = settings.shortcuts;
    const onKeyDown = (e: KeyboardEvent) => {
      // Universal Command Palette (Ctrl+K / Cmd+K) works anywhere
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
        return;
      }
      if (commandPaletteOpen) return;
      if (isEditableElement(document.activeElement)) return;

      if (matchesShortcut(e, sc.projectPrepared || 'F9')) {
        e.preventDefault();
        if (liveState?.previewScene) {
          void window.jaProyecciones
            .publishToOutputs({ scene: liveState.previewScene })
            .then((next) => {
              if (next?.lastError) notify(next.lastError);
            });
        } else {
          notify(`Primero prepara una escena en Vista Previa antes de proyectar (${sc.projectPrepared || 'F9'}).`);
        }
      } else if (matchesShortcut(e, 'Shift+F10')) {
        e.preventDefault();
        void handleBlackAllOutputs();
      } else if (matchesShortcut(e, sc.toggleBlack || 'F10')) {
        e.preventDefault();
        if (liveState?.inspectedOutputId) {
          void window.jaProyecciones.setOutputAction(liveState.inspectedOutputId, {
            type: 'toggle-black',
          });
        }
      } else if (matchesShortcut(e, sc.nextProgramCue || 'Ctrl+ArrowRight')) {
        e.preventDefault();
        handleStepProgramCue('next');
      } else if (matchesShortcut(e, sc.prevProgramCue || 'Ctrl+ArrowLeft')) {
        e.preventDefault();
        handleStepProgramCue('prev');
      } else if (matchesShortcut(e, sc.stopAllAudio || 'Ctrl+Shift+M')) {
        e.preventDefault();
        void window.jaProyecciones.stopAllAudio();
        notify('Todo el audio detenido.');
      } else if (matchesShortcut(e, sc.focusSearch || 'Ctrl+F')) {
        e.preventDefault();
        const searchEl = document.querySelector<HTMLInputElement>(
          '.module-sticky-bar input.search-input-field, .module-sticky-bar input[type="search"], .module-sticky-bar input.input'
        );
        if (searchEl) {
          searchEl.focus();
          searchEl.select();
        } else {
          setCommandPaletteOpen(true);
        }
      } else if (
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        activeModule !== 'presentaciones' &&
        liveState?.inspectedOutputId
      ) {
        // Global wireless presentation clicker support (PageDown/PageUp/B/.) even when operator switched tabs!
        const inspected = liveState.outputs.find((o) => o.id === liveState.inspectedOutputId);
        if (inspected?.scene?.type === 'pdf-page') {
          if (e.key === 'PageDown') {
            e.preventDefault();
            void window.jaProyecciones.stepLivePresentation({
              outputId: inspected.id,
              direction: 'next',
            });
          } else if (e.key === 'PageUp') {
            e.preventDefault();
            void window.jaProyecciones.stepLivePresentation({
              outputId: inspected.id,
              direction: 'prev',
            });
          } else if (e.key === 'b' || e.key === 'B' || e.key === '.') {
            e.preventDefault();
            void window.jaProyecciones.setOutputAction(inspected.id, { type: 'toggle-black' });
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    settings.shortcuts,
    commandPaletteOpen,
    liveState?.previewScene,
    liveState?.inspectedOutputId,
    liveState?.outputs,
    activeModule,
    handleStepProgramCue,
    handleBlackAllOutputs,
    notify,
  ]);

  const appendToActivePlaylist = async (entry: PlaylistEntry) => {
    const allowedKinds = new Set<PlaylistEntry['kind']>(['hymn', 'canto', 'audio', 'video', 'youtube']);
    if (!allowedKinds.has(entry.kind)) {
      notify('La Lista musical solo acepta videos, audios, himnos, cantos o YouTube (no imágenes ni textos).');
      return;
    }
    if (entry.assetId) {
      const asset = assetsById.get(entry.assetId);
      if (asset && asset.mediaType !== 'audio' && asset.mediaType !== 'video') {
        notify(`«${asset.displayName}» no es video ni audio. Suelta imágenes o textos en «Programa de culto».`);
        return;
      }
    }
    let target = activePlaylist;
    if (!target) {
      const principal = liveState?.outputs.find((o) => o.role === 'principal');
      target = {
        id: `pl-${Date.now()}`,
        name: 'Lista musical principal',
        mode: 'normal',
        autoNext: true,
        autoPublish: false,
        targetOutputIds: principal ? [principal.id] : [],
        entries: [],
        updatedAt: new Date().toISOString(),
      };
    }
    const updated: Playlist = {
      ...target,
      entries: [...target.entries, entry],
      updatedAt: new Date().toISOString(),
    };
    await window.jaProyecciones.savePlaylist(updated);
    const list = await window.jaProyecciones.listPlaylists();
    setPlaylists(list);
    setActivePlaylistId(updated.id);
    setQueueTab('lista');
    notify(`«${entry.title}» agregado a «${updated.name}».`);
  };

  const appendCueToActiveProgram = async (cue: Omit<Cue, 'id' | 'order'>) => {
    let targetProg = activeProgram;
    const now = new Date().toISOString();
    if (!targetProg) {
      targetProg = {
        id: `prog-${Date.now()}`,
        title: 'Programa de culto',
        date: now.slice(0, 10),
        church: '',
        district: '',
        venue: 'inside',
        enabledClubs: [],
        templateId: 'blank',
        templateVersion: '1.0',
        printedTotalMinutes: null,
        blocks: [
          {
            id: `blk-${Date.now()}`,
            order: 1,
            title: 'Orden del culto',
            plannedMinutes: null,
            notes: '',
            subcues: [],
            enabled: true,
          },
        ],
        confirmedVariants: {},
        createdAt: now,
        updatedAt: now,
      };
    }
    const blocks = [...targetProg.blocks];
    if (blocks.length === 0) {
      blocks.push({
        id: `blk-${Date.now()}`,
        order: 1,
        title: 'Orden del culto',
        plannedMinutes: null,
        notes: '',
        subcues: [],
        enabled: true,
      });
    }
    const lastIdx = blocks.length - 1;
    const lastBlk = blocks[lastIdx];
    const nextCue: Cue = {
      ...cue,
      id: `cue-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      order: lastBlk.subcues.length + 1,
    };
    blocks[lastIdx] = { ...lastBlk, subcues: [...lastBlk.subcues, nextCue] };
    const updated = { ...targetProg, blocks, updatedAt: now };
    await window.jaProyecciones.saveProgram(updated);
    setPrograms(await window.jaProyecciones.listPrograms());
    if (!activeProgram) {
      void window.jaProyecciones.setSelection({ activeProgramId: updated.id });
    }
    setQueueTab('programa');
    notify(`«${cue.title}» agregado al programa «${updated.title}».`);
  };

  const handleDropItemToProgram = (item: DragItemPayload) => {
    if (item.kind === 'hymnal') {
      const h = hymnalItemsById.get(item.hymnalItemId);
      if (!h) return;
      void appendCueToActiveProgram({
        title: h.numberLabel ? `${h.numberLabel} · ${h.title}` : h.title,
        type: h.mediaType === 'audio' ? 'audio' : 'asset',
        hymnalItemId: h.id,
        hymnalCollectionId: h.collectionId,
        hymnalRelativePath: h.relativePath,
        hymnalMediaType: h.mediaType,
        advancePolicy: 'manual',
        enabled: true,
      });
    } else if (item.kind === 'asset') {
      const a = assetsById.get(item.assetId);
      if (!a) return;
      void appendCueToActiveProgram({
        title: a.displayName,
        type: a.mediaType === 'audio' ? 'audio' : 'asset',
        assetId: a.id,
        advancePolicy: 'manual',
        enabled: true,
      });
    } else if (item.kind === 'template') {
      void appendCueToActiveProgram({
        title: item.template.title,
        type: 'text',
        manualText: item.template,
        advancePolicy: 'manual',
        enabled: true,
      });
    } else if (item.kind === 'bible') {
      void appendCueToActiveProgram({
        title: `Biblia · ${item.reference}`,
        type: 'bible',
        bibleReference: item.reference,
        bibleText: item.text,
        bibleVersionName: item.versionName,
        bibleStyle: item.style,
        advancePolicy: 'manual',
        enabled: true,
      });
    } else if (item.kind === 'youtube') {
      void appendCueToActiveProgram({
        title: item.video.title,
        type: 'youtube',
        youtubeId: item.video.videoId,
        advancePolicy: 'manual',
        enabled: true,
      });
    }
  };

  const handleDropItemToPlaylist = (item: DragItemPayload) => {
    if (item.kind === 'hymnal') {
      const h = hymnalItemsById.get(item.hymnalItemId);
      if (!h) return;
      void appendToActivePlaylist({
        id: `pe-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: h.numberLabel ? `${h.numberLabel} · ${h.title}` : h.title,
        kind: h.collectionId === 'cantos-juveniles' ? 'canto' : 'hymn',
        hymnalItemId: h.id,
        hymnalCollectionId: h.collectionId,
        hymnalRelativePath: h.relativePath,
        mediaUrl: buildHymnalMediaUrl(h.id),
        audioOnly: h.mediaType === 'audio',
      });
    } else if (item.kind === 'asset') {
      const a = assetsById.get(item.assetId);
      if (!a) return;
      if (a.mediaType !== 'audio' && a.mediaType !== 'video') {
        notify(
          `«${a.displayName}» es una ${a.mediaType === 'image' ? 'imagen' : 'diapositiva/documento'}. La Lista musical solo acepta videos y audios; suéltalo en «Programa de culto».`
        );
        return;
      }
      void appendToActivePlaylist({
        id: `pe-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: a.displayName,
        kind: a.mediaType === 'audio' ? 'audio' : 'video',
        assetId: a.id,
        mediaUrl: buildAssetMediaUrl(a.id),
        audioOnly: a.mediaType === 'audio',
      });
    } else if (item.kind === 'youtube') {
      void appendToActivePlaylist({
        id: `pe-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: item.video.title,
        kind: 'youtube',
        youtubeId: item.video.videoId,
        mediaUrl: item.video.embedUrl,
        audioOnly: false,
      });
    } else {
      notify('La Lista musical es para himnos, cantos, YouTube, audio y video. Suelta textos o Biblia en «Programa de culto».');
    }
  };

  const handleOpenManualPage = (page: number) => {
    setManualPage(page);
    setActiveModule('manual');
  };

  // Global OS Drag & Drop file importer (Windows Explorer / macOS Finder -> JA Proyecciones Lab)
  const isExternalOsFileDrag = (e: React.DragEvent): boolean => {
    const types = Array.from(e.dataTransfer?.types ?? []);
    return types.includes('Files') && !types.includes('application/x-ja-proyecciones-item');
  };

  const handleOsDragEnter = (e: React.DragEvent) => {
    if (!isExternalOsFileDrag(e)) return;
    e.preventDefault();
    osDragDepthRef.current += 1;
    setOsFileDragActive(true);
  };

  const handleOsDragOver = (e: React.DragEvent) => {
    if (!isExternalOsFileDrag(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleOsDragLeave = (e: React.DragEvent) => {
    if (!isExternalOsFileDrag(e)) return;
    e.preventDefault();
    osDragDepthRef.current = Math.max(0, osDragDepthRef.current - 1);
    if (osDragDepthRef.current === 0) setOsFileDragActive(false);
  };

  const handleOsFileDrop = async (e: React.DragEvent) => {
    if (!isExternalOsFileDrag(e)) return;
    e.preventDefault();
    osDragDepthRef.current = 0;
    setOsFileDragActive(false);

    const droppedFiles = Array.from(e.dataTransfer?.files ?? []);
    const paths = droppedFiles
      .map((f) => window.jaProyecciones.getPathForFile(f))
      .filter((p): p is string => Boolean(p && p.trim().length > 0));

    if (paths.length === 0) {
      notify('No se detectaron rutas locales válidas al soltar archivos.');
      return;
    }

    const pptxPaths = paths.filter((p) => /\.(pptx|ppt|ppsx|odp)$/i.test(p));
    const mediaPaths = paths.filter((p) => !/\.(pptx|ppt|ppsx|odp)$/i.test(p));

    let importedCount = 0;
    let pptxCount = 0;

    if (pptxPaths.length > 0) {
      for (const fp of pptxPaths) {
        const res = await window.jaProyecciones.importPowerPointFile(fp);
        if (!res.canceled && !res.error) pptxCount++;
      }
    }

    if (mediaPaths.length > 0) {
      const targetFondos = activeModule === 'fondos';
      const targetDocs = activeModule === 'presentaciones' && mediaPaths.every((p) => /\.pdf$/i.test(p));
      const added = await window.jaProyecciones.importMediaFiles({
        mode: targetFondos || targetDocs ? 'copy' : 'link',
        category: targetFondos ? 'fondos' : targetDocs ? 'documentos' : undefined,
        source: targetFondos ? 'background' : 'imported',
        filePaths: mediaPaths,
      });
      importedCount = added.length;
    }

    if (importedCount > 0 || pptxCount > 0) {
      const [nextAssets, nextSlides] = await Promise.all([
        window.jaProyecciones.listAssets(),
        window.jaProyecciones.listSlides(),
      ]);
      setAssets(nextAssets);
      setSlides(nextSlides);
      if (pptxCount > 0 && importedCount === 0) {
        setActiveModule('presentaciones');
        notify(`${pptxCount} presentación(es) PowerPoint importada(s) al soltar.`);
      } else if (activeModule === 'inicio' && importedCount > 0) {
        setActiveModule('multimedia');
        notify(`${importedCount} archivo(s) multimedia agregado(s) al sistema.`);
      } else {
        const destLabel =
          activeModule === 'fondos'
            ? 'Fondos y logos'
            : activeModule === 'presentaciones'
            ? 'Presentaciones'
            : 'Multimedia';
        notify(
          `${importedCount + pptxCount} archivo(s) procesado(s) en ${destLabel} (duplicados reutilizados automáticamente).`
        );
      }
    } else {
      notify('Ninguno de los archivos soltados es un formato compatible (MP4, AVI, WebM, PNG, JPG, MP3, WAV, PDF, PPTX).');
    }
  };

  const openModule = useCallback((mod: ModuleId) => {
    setActivePinnedMinistryId(null);
    setActiveModule(mod);
  }, []);

  const pinnedMinistries = useMemo(
    () => getPinnedMinistries(settings.customMinistries),
    [settings.customMinistries]
  );

  const activePinnedMinistry = useMemo(
    () =>
      activePinnedMinistryId
        ? pinnedMinistries.find((m) => m.id === activePinnedMinistryId) ?? null
        : null,
    [activePinnedMinistryId, pinnedMinistries]
  );

  const handleReassignDeletedMinistry = useCallback(
    async (deletedMinistryId: string) => {
      const normDel = normalizeMinistryId(deletedMinistryId);
      const affectedAssets = assets.filter((a) => normalizeMinistryId(a.ministry) === normDel);
      for (const a of affectedAssets) {
        await window.jaProyecciones.updateAsset(a.id, { ministry: 'general' });
      }
      const affectedTpls = customTemplates.filter(
        (t) => normalizeMinistryId(t.ministry) === normDel
      );
      for (const t of affectedTpls) {
        await window.jaProyecciones.saveCustomTemplate({ ...t, ministry: 'general' });
      }
      if (affectedAssets.length > 0) setAssets(await window.jaProyecciones.listAssets());
      if (affectedTpls.length > 0) {
        setCustomTemplates(await window.jaProyecciones.listCustomTemplates());
      }
      if (activePinnedMinistryId === deletedMinistryId) setActivePinnedMinistryId(null);
    },
    [assets, customTemplates, activePinnedMinistryId]
  );

  const handleUnpinMinistry = useCallback(
    async (m: MinistrySection) => {
      const next = upsertMinistry(resolveMinistries(settings.customMinistries), {
        ...m,
        pinnedToSidebar: false,
      });
      setSettings(await window.jaProyecciones.updateSettings({ customMinistries: next }));
      if (activePinnedMinistryId === m.id) setActivePinnedMinistryId(null);
      notify(`«${m.name}» quitado de la barra lateral.`);
    },
    [settings.customMinistries, activePinnedMinistryId, notify]
  );

  if (!liveState) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        Cargando JA Proyecciones Lab...
      </div>
    );
  }

  const physicalOutputs = liveState.outputs.filter(
    (o) => !o.isLocalProgram && o.role !== 'operator' && o.connected
  );
  const openOutputsCount = liveState.outputs.filter((o) => o.role !== 'operator' && o.visible).length;
  const totalOutputsCount = Math.max(
    1,
    liveState.outputs.filter((o) => o.role !== 'operator').length
  );

  return (
    <div
      className="app-shell"
      onDragEnter={handleOsDragEnter}
      onDragOver={handleOsDragOver}
      onDragLeave={handleOsDragLeave}
      onDrop={(e) => void handleOsFileDrop(e)}
    >
      {osFileDragActive && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10050,
            background: 'rgba(6, 18, 36, 0.86)',
            backdropFilter: 'blur(6px)',
            border: '3px dashed var(--accent-gold)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            pointerEvents: 'none',
            textAlign: 'center',
            padding: 24,
          }}
        >
          <div style={{ fontSize: 44 }}>📂</div>
          <div style={{ fontSize: 20, fontWeight: 800, color: '#FFFFFF' }}>
            Suelta tus archivos para agregarlos a{' '}
            <span style={{ color: 'var(--accent-gold)' }}>
              {activeModule === 'fondos'
                ? 'Fondos y Logos'
                : activeModule === 'presentaciones'
                ? 'Presentaciones'
                : 'Multimedia'}
            </span>
          </div>
          <div style={{ fontSize: 13, color: '#CBDFF5' }}>
            Videos (MP4, AVI, WebM, MOV), Imágenes (PNG, JPG, WebP), Audios (MP3, WAV), PDF y PowerPoint (PPTX)
          </div>
        </div>
      )}
      {/* Persistent Single Global Solo Audio Controller */}
      <SoloAudioController
        liveState={liveState}
        audioOutputDeviceId={settings.audioOutputDeviceId}
        bgmFadeMs={settings.bgmFadeMs}
        fadeOutSeq={soloFadeOutSeq}
      />

      {/* 1. TOPBAR (Responsive JA Header with UI Zoom + Drawer Controls) */}
      <header className="topbar">
        <div className="topbar-brand">
          <button
            className={`btn btn-xs ${!sidebarCollapsed ? 'btn-active-toggle' : ''}`}
            onClick={() => setSidebarCollapsed((v) => !v)}
            title={sidebarCollapsed ? 'Expandir menú lateral' : 'Compactar menú a íconos'}
            aria-label="Alternar menú lateral"
          >
            ☰
          </button>
          <div className="brand-emblem-wrap">
            <img
              src={appInfo?.customIconUrl || jaLogoOficial}
              alt="Logo JA"
              className="brand-emblem-img"
            />
          </div>
          <div className="brand-text-col">
            <div className="row" style={{ gap: 6 }}>
              <span className="brand-title">JA Proyecciones Lab</span>
              {appInfo?.isPortable && <span className="badge badge-gold">PORTABLE</span>}
            </div>
            <span className="brand-sub">PROYECCIÓN Y MULTIMEDIA · MINISTERIO JUVENIL</span>
          </div>
          <span className="topbar-library-pill">
            {hymnalItems.length + assets.length} recursos
          </span>
        </div>

        <div className="topbar-center">
          <button
            className="topbar-status-chip topbar-chip-btn"
            onClick={() => setCommandPaletteOpen(true)}
            title="Buscador rápido universal: himnos, Biblia, videos, PDF y YouTube (Ctrl+K)"
          >
            <span>🔍</span>
            <span>
              Buscar <strong style={{ opacity: 0.78, fontSize: 10 }}>Ctrl+K</strong>
            </span>
          </button>
          <button
            className="topbar-status-chip topbar-chip-btn"
            onClick={() => setMultipantallaDrawerOpen((v) => !v)}
            title="Abrir panel desplegable de pantallas y salidas"
          >
            <span>🖥</span>
            <span>
              Pantallas: <strong>{openOutputsCount}/{totalOutputsCount}</strong> ▾
            </span>
          </button>
          <button
            className={`topbar-status-chip topbar-chip-btn ${remoteStatus?.running ? 'is-live' : ''}`}
            onClick={() => setRemoteModalOpen(true)}
            title={
              remoteStatus?.running
                ? `Control Remoto Wi-Fi activo (${remoteStatus.connectedClients} conectados) — clic para ver QR y PIN`
                : 'Activar Control Remoto Web para iPad, tablet o celular (Wi-Fi local)'
            }
          >
            <span>📱</span>
            <span>
              Remoto
              {remoteStatus?.running ? (
                <>
                  {' '}
                  · <strong>{remoteStatus.connectedClients}</strong>
                </>
              ) : null}
            </span>
          </button>
          <span className={`topbar-status-chip ${physicalOutputs.length > 0 && openOutputsCount > 0 ? 'is-live' : 'is-local'}`}>
            <span className="status-dot" />
            <span>
              <strong>
                {physicalOutputs.length > 0 && openOutputsCount > 0
                  ? 'En vivo'
                  : physicalOutputs.length > 0
                  ? 'Proyector listo'
                  : 'Local'}
              </strong>
            </span>
          </span>
          {liveState.outputsLocked && (
            <span className="badge badge-danger">🔒 BLOQ</span>
          )}
          {liveState.rehearsalMode && (
            <span className="badge badge-warn">ENSAYO</span>
          )}
          {liveState.displayWarning && (
            <span className="badge badge-danger">{liveState.displayWarning}</span>
          )}
        </div>

        <div className="topbar-actions">
          <div className="row" style={{ gap: 2 }} title="Ajustar escala de la interfaz para cualquier pantalla">
            <button
              className="btn btn-xs"
              disabled={uiZoom <= 80}
              onClick={() => setUiZoom((z) => Math.max(80, z - 5))}
              title="Reducir tamaño de interfaz"
            >
              A-
            </button>
            <button
              className="btn btn-xs btn-ghost"
              style={{ minWidth: 38, padding: '2px 4px', fontSize: 10.5 }}
              onClick={() => setUiZoom(100)}
              title="Restablecer escala al 100%"
            >
              {uiZoom}%
            </button>
            <button
              className="btn btn-xs"
              disabled={uiZoom >= 115}
              onClick={() => setUiZoom((z) => Math.min(115, z + 5))}
              title="Aumentar tamaño de interfaz"
            >
              A+
            </button>
          </div>
          <button
            className={`btn btn-xs ${liveState.rehearsalMode ? 'btn-warn' : ''}`}
            onClick={() => void window.jaProyecciones.toggleRehearsalMode()}
            title="Alternar modo ensayo"
          >
            Ensayo
          </button>
          <button
            className={`btn btn-xs ${!queueCollapsed ? 'btn-active-toggle' : ''}`}
            onClick={() => setQueueCollapsed((v) => !v)}
            title="Mostrar u ocultar panel derecho de Programa y Lista musical"
          >
            {queueCollapsed ? '☰ Cola' : 'Ocultar cola'}
          </button>
        </div>
      </header>

      {/* 2. UPPER RESIZABLE STAGE + MULTIPANTALLA */}
      <MonitorsAndOutputsBar
        liveState={liveState}
        assetsById={assetsById}
        defaultLogoAssetId={settings.defaultLogoAssetId}
        stageHeight={stageHeight}
        onChangeStageHeight={handleChangeStageHeight}
        onApplyPreset={handleApplyStagePreset}
        multipantallaPinned={multipantallaPinned}
        onToggleMultipantallaPinned={() => setMultipantallaPinned((v) => !v)}
        multipantallaDrawerOpen={multipantallaDrawerOpen}
        onOpenMultipantallaDrawer={() => setMultipantallaDrawerOpen(true)}
        onCloseMultipantallaDrawer={() => setMultipantallaDrawerOpen(false)}
        onBlackAllOutputs={() => void handleBlackAllOutputs()}
        onNotify={notify}
      />

      {/* 3. LOWER 3-COLUMN WORKSPACE (Responsive + Collapsible Sidebar + FreeShow Quick Dock) */}
      <div
        className={`lower-workspace ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${
          queueCollapsed ? 'queue-collapsed' : ''
        }`}
      >
        {/* Left Navigation Sidebar (Collapsible Sections + Icon-Rail Mode) */}
        <nav className="sidebar-nav" aria-label="Módulos principales">
          {!sidebarCollapsed && (
            <div className="nav-section-label" onClick={() => setLiveGroupOpen((v) => !v)}>
              <span>En Vivo</span>
              <span>{liveGroupOpen ? '▾' : '▸'}</span>
            </div>
          )}
          {(sidebarCollapsed || liveGroupOpen) &&
            LIVE_MODULES.map((m) => (
              <button
                key={m.id}
                className={`nav-item ${!activePinnedMinistry && activeModule === m.id ? 'active' : ''}`}
                onClick={() => openModule(m.id)}
                title={m.label}
              >
                <span className="nav-item-icon">{m.icon}</span>
                {!sidebarCollapsed && <span className="nav-item-text">{m.label}</span>}
                {!sidebarCollapsed && m.id === 'himnario' && hymnalItems.length > 0 && (
                  <span className="nav-item-badge">{hymnalItems.length}</span>
                )}
                {!sidebarCollapsed &&
                  m.id === 'youtube' &&
                  (settings.savedYouTubeVideos?.length ?? 0) > 0 && (
                    <span className="nav-item-badge">{settings.savedYouTubeVideos?.length}</span>
                  )}
              </button>
            ))}

          {/* Pinned Ministries Section (User-Editable Sidebar Shortcuts: MM, MIA, ES, Custom...) */}
          {!sidebarCollapsed && (
            <div
              className="nav-section-label"
              onClick={() => setMinistryManagerOpen(true)}
              title="Crear o fijar ministerios en la barra lateral"
            >
              <span>Ministerios</span>
              <span style={{ color: 'var(--accent-gold)', fontWeight: 700 }}>+ ⚙</span>
            </div>
          )}
          {pinnedMinistries.map((pm) => (
            <button
              key={pm.id}
              className={`nav-item ${activePinnedMinistry?.id === pm.id ? 'active' : ''}`}
              style={{ borderLeftColor: activePinnedMinistry?.id === pm.id ? pm.color : undefined }}
              onClick={() => setActivePinnedMinistryId(pm.id)}
              title={`${pm.name} (fijado)`}
            >
              <span className="nav-item-icon">{pm.icon}</span>
              {!sidebarCollapsed && (
                <span className="nav-item-text">{pm.shortName || pm.name}</span>
              )}
            </button>
          ))}
          {!sidebarCollapsed && pinnedMinistries.length === 0 && (
            <button
              className="nav-item"
              style={{ opacity: 0.78, fontSize: 11.5 }}
              onClick={() => setMinistryManagerOpen(true)}
              title="Fijar MM, MIA, Escuela Sabática o crear secciones personalizadas"
            >
              <span className="nav-item-icon">📌</span>
              <span className="nav-item-text">Fijar ministerio...</span>
            </button>
          )}

          {!sidebarCollapsed && (
            <div className="nav-section-label" onClick={() => setToolsGroupOpen((v) => !v)}>
              <span>Herramientas</span>
              <span>{toolsGroupOpen ? '▾' : '▸'}</span>
            </div>
          )}
          {(sidebarCollapsed || toolsGroupOpen) &&
            TOOLS_MODULES.map((m) => (
              <button
                key={m.id}
                className={`nav-item ${!activePinnedMinistry && activeModule === m.id ? 'active' : ''}`}
                onClick={() => openModule(m.id)}
                title={m.label}
              >
                <span className="nav-item-icon">{m.icon}</span>
                {!sidebarCollapsed && <span className="nav-item-text">{m.label}</span>}
                {!sidebarCollapsed && m.id === 'listas' && playlists.length > 0 && (
                  <span className="nav-item-badge">{playlists.length}</span>
                )}
              </button>
            ))}

          {!sidebarCollapsed && (
            <div className="nav-section-label" onClick={() => setYouthGroupOpen((v) => !v)}>
              <span>Clubes y Ceremonias</span>
              <span>{youthGroupOpen ? '▾' : '▸'}</span>
            </div>
          )}
          {(sidebarCollapsed ? false : youthGroupOpen) &&
            YOUTH_MODULES.map((m) => (
              <button
                key={m.id}
                className={`nav-item ${!activePinnedMinistry && activeModule === m.id ? 'active' : ''}`}
                onClick={() => openModule(m.id)}
                title={m.label}
              >
                <span className="nav-item-icon">{m.icon}</span>
                <span className="nav-item-text">{m.label}</span>
              </button>
            ))}

          {sidebarCollapsed && (
            <button
              className={`nav-item ${!activePinnedMinistry && YOUTH_MODULES.some((y) => y.id === activeModule) ? 'active' : ''}`}
              onClick={() => {
                setSidebarCollapsed(false);
                setYouthGroupOpen(true);
              }}
              title="Abrir menú de Clubes y Ceremonias JA"
            >
              <span className="nav-item-icon">🎖</span>
            </button>
          )}

          {!sidebarCollapsed && <div className="nav-section-label">Sistema</div>}
          <button
            className={`nav-item ${!activePinnedMinistry && activeModule === 'inicio' ? 'active' : ''}`}
            onClick={() => openModule('inicio')}
            title="Inicio"
          >
            <span className="nav-item-icon">🏠</span>
            {!sidebarCollapsed && <span className="nav-item-text">Inicio</span>}
          </button>
          <button
            className="nav-item"
            onClick={() => void window.jaProyecciones.openSettingsWindow()}
            title="Abrir Configuración en ventana independiente"
          >
            <span className="nav-item-icon">⚙</span>
            {!sidebarCollapsed && <span className="nav-item-text">Configuración</span>}
          </button>

          {/* Official JA Emblem Footer inside Sidebar */}
          <div className="sidebar-ja-footer">
            <img
              src={appInfo?.customIconUrl || jaLogoOficial}
              alt="Emblema Oficial JA"
              className="sidebar-ja-emblem"
              style={sidebarCollapsed ? { width: 32 } : undefined}
            />
            {!sidebarCollapsed && <span className="sidebar-ja-caption">Jóvenes Adventistas</span>}
          </div>
        </nav>

        {/* Center Active Module Viewport (Zero duplicate top navigation bar!) */}
        <div className="center-workspace-col">
          <main
            className={`module-viewport ${
              activePinnedMinistry || STICKY_SHELL_MODULES.has(activeModule)
                ? 'is-sticky-shell'
                : 'is-scrollable-view'
            }`}
          >
          <Suspense
            fallback={
              <div style={{ padding: 20, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Cargando módulo...
              </div>
            }
          >
          {activePinnedMinistry ? (
            <MinistryWorkspaceView
              ministry={activePinnedMinistry}
              settings={settings}
              assets={assets}
              customTemplates={customTemplates}
              onRefreshAssets={async () => setAssets(await window.jaProyecciones.listAssets())}
              onSaveCustomTemplate={async (tpl) => {
                const saved = await window.jaProyecciones.saveCustomTemplate(tpl);
                setCustomTemplates(await window.jaProyecciones.listCustomTemplates());
                return saved;
              }}
              onOpenMinistryManager={() => setMinistryManagerOpen(true)}
              onUnpinMinistry={handleUnpinMinistry}
              onOpenPlantillasForMinistry={(mId) => {
                setActivePinnedMinistryId(null);
                setPlantillasTab('culto');
                setPlantillasMinistry(mId);
                setActiveModule('plantillas');
              }}
              onPrepareScene={handlePrepareScene}
              onPublishScene={handlePublishScene}
              onPlaySoloAudio={({ assetId, mediaUrl, title }) => {
                void window.jaProyecciones.controlSoloAudio({
                  action: 'load',
                  assetId,
                  mediaUrl,
                  title,
                });
                notify(`Solo audio: ${title}`);
              }}
              onAddAssetToProgram={(asset) =>
                void appendCueToActiveProgram({
                  title: asset.displayName,
                  type: asset.mediaType === 'audio' ? 'audio' : 'asset',
                  assetId: asset.id,
                  advancePolicy: 'manual',
                  enabled: true,
                })
              }
              onAddAssetToPlaylist={(asset, audioOnly) =>
                void appendToActivePlaylist({
                  id: `pl-ast-${asset.id}-${Date.now()}`,
                  title: asset.displayName,
                  kind: asset.mediaType === 'audio' ? 'audio' : 'video',
                  assetId: asset.id,
                  mediaUrl: buildAssetMediaUrl(asset.id),
                  audioOnly: Boolean(audioOnly || asset.mediaType === 'audio'),
                })
              }
              onAddTemplateToProgram={(tpl) =>
                void appendCueToActiveProgram({
                  title: tpl.title,
                  type: 'text',
                  manualText: tpl,
                  advancePolicy: 'manual',
                  enabled: true,
                })
              }
              onNotify={notify}
            />
          ) : (
            <>
          {activeModule === 'biblia' && (
            <BibliaView
              liveState={liveState}
              bibleVersions={bibleVersions}
              bibleStyles={bibleStyles}
              activeBibleStyleId={settings.activeBibleStyleId}
              savedActiveBibleStyle={settings.activeBibleStyle}
              backgroundAssets={assets}
              onRefreshBible={async () => {
                setBibleVersions(await window.jaProyecciones.listBibleVersions());
              }}
              onRefreshAssets={async () => {
                setAssets(await window.jaProyecciones.listAssets());
              }}
              onSaveBibleStyle={async (style) => {
                await window.jaProyecciones.saveBibleStyle(style);
                const [styles, nextStg] = await Promise.all([
                  window.jaProyecciones.listBibleStyles(),
                  window.jaProyecciones.updateSettings({
                    activeBibleStyleId: style.id,
                    activeBibleStyle: style,
                  }),
                ]);
                setBibleStyles(styles);
                setSettings(nextStg);
              }}
              onDeleteBibleStyle={async (id) => {
                await window.jaProyecciones.deleteBibleStyle(id);
                const styles = await window.jaProyecciones.listBibleStyles();
                setBibleStyles(styles);
                if (settings.activeBibleStyleId === id) {
                  const fallback = styles[0] ?? null;
                  const nextStg = await window.jaProyecciones.updateSettings({
                    activeBibleStyleId: fallback?.id ?? null,
                    activeBibleStyle: fallback,
                  });
                  setSettings(nextStg);
                }
              }}
              onPersistActiveBibleStyle={async (style) => {
                const nextStg = await window.jaProyecciones.updateSettings({
                  activeBibleStyleId: style.id,
                  activeBibleStyle: style,
                });
                setSettings(nextStg);
              }}
              onPrepareScene={handlePrepareScene}
              onPublishScene={handlePublishScene}
              onAddBibleToProgram={(opts) =>
                void appendCueToActiveProgram({
                  title: `Biblia · ${opts.reference}`,
                  type: 'bible',
                  bibleReference: opts.reference,
                  bibleText: opts.text,
                  bibleVersionName: opts.versionName,
                  bibleStyle: opts.style,
                  advancePolicy: 'manual',
                  enabled: true,
                })
              }
              onNotify={notify}
            />
          )}

          {activeModule === 'himnario' && (
            <HimnarioView
              settings={settings}
              hymnalItems={hymnalItems}
              songs={songs}
              diagnostics={diagnostics}
              onRefreshHymnal={async () => {
                const [stg, items, diags] = await Promise.all([
                  window.jaProyecciones.getSettings(),
                  window.jaProyecciones.listHymnalItems(),
                  window.jaProyecciones.getScanDiagnostics(),
                ]);
                setSettings(stg);
                setHymnalItems(items);
                setDiagnostics(diags);
              }}
              onSaveSong={async (s) => {
                await window.jaProyecciones.saveSong(s);
                setSongs(await window.jaProyecciones.listSongs());
              }}
              onDeleteSong={async (id) => {
                await window.jaProyecciones.deleteSong(id);
                setSongs(await window.jaProyecciones.listSongs());
              }}
              onPrepareScene={handlePrepareScene}
              onPublishScene={handlePublishScene}
              onPlaySoloAudio={({ mediaUrl, title }) => {
                void window.jaProyecciones.controlSoloAudio({
                  action: 'load',
                  mediaUrl,
                  title,
                });
                notify(`Solo audio: ${title}`);
              }}
              onAddHymnalToPlaylist={(item, audioOnly) =>
                void appendToActivePlaylist({
                  id: `pe-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  title: item.numberLabel ? `${item.numberLabel} · ${item.title}` : item.title,
                  kind: item.collectionId === 'cantos-juveniles' ? 'canto' : 'hymn',
                  hymnalItemId: item.id,
                  hymnalCollectionId: item.collectionId,
                  hymnalRelativePath: item.relativePath,
                  mediaUrl: buildHymnalMediaUrl(item.id),
                  audioOnly: audioOnly ?? item.mediaType === 'audio',
                })
              }
              onAddHymnalToProgram={(item) =>
                void appendCueToActiveProgram({
                  title: item.numberLabel ? `${item.numberLabel} · ${item.title}` : item.title,
                  type: item.mediaType === 'audio' ? 'audio' : 'asset',
                  hymnalItemId: item.id,
                  hymnalCollectionId: item.collectionId,
                  hymnalRelativePath: item.relativePath,
                  hymnalMediaType: item.mediaType,
                  advancePolicy: 'manual',
                  enabled: true,
                })
              }
              onNotify={notify}
            />
          )}

          {activeModule === 'multimedia' && (
            <MultimediaView
              settings={settings}
              assets={assets}
              hymnalItems={hymnalItems}
              onRefreshAssets={async () => {
                const [stg, asList] = await Promise.all([
                  window.jaProyecciones.getSettings(),
                  window.jaProyecciones.listAssets(),
                ]);
                setSettings(stg);
                setAssets(asList);
              }}
              onUpdateSettings={async (patch) => {
                setSettings(await window.jaProyecciones.updateSettings(patch));
              }}
              onOpenMinistryManager={() => setMinistryManagerOpen(true)}
              onPrepareScene={handlePrepareScene}
              onPublishScene={handlePublishScene}
              onPlaySoloAudio={({ assetId, mediaUrl, title }) => {
                void window.jaProyecciones.controlSoloAudio({
                  action: 'load',
                  assetId,
                  mediaUrl,
                  title,
                });
                notify(`Solo audio: ${title}`);
              }}
              onAddAssetToPlaylist={(asset, audioOnly) =>
                void appendToActivePlaylist({
                  id: `pe-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  title: asset.displayName,
                  kind: asset.mediaType === 'audio' ? 'audio' : 'video',
                  assetId: asset.id,
                  mediaUrl: buildAssetMediaUrl(asset.id),
                  audioOnly: audioOnly ?? asset.mediaType === 'audio',
                })
              }
              onAddAssetToProgram={(asset) =>
                void appendCueToActiveProgram({
                  title: asset.displayName,
                  type: asset.mediaType === 'audio' ? 'audio' : 'asset',
                  assetId: asset.id,
                  advancePolicy: 'manual',
                  enabled: true,
                })
              }
              onNotify={notify}
            />
          )}

          {activeModule === 'youtube' && (
            <YouTubeView
              settings={settings}
              onUpdateSettings={async (patch) => {
                setSettings(await window.jaProyecciones.updateSettings(patch));
              }}
              onPrepareScene={handlePrepareScene}
              onPublishScene={handlePublishScene}
              onPlaySoloAudio={({ mediaUrl, title }) => {
                void window.jaProyecciones.controlSoloAudio({
                  action: 'load',
                  mediaUrl,
                  title,
                });
                notify(`Solo audio (YouTube): ${title}`);
              }}
              onAddYouTubeToPlaylist={(entry) =>
                void appendToActivePlaylist({
                  id: `pe-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  title: entry.title,
                  kind: 'youtube',
                  youtubeId: entry.videoId,
                  mediaUrl: entry.embedUrl,
                  audioOnly: false,
                })
              }
              onAddYouTubeToProgram={(entry) =>
                void appendCueToActiveProgram({
                  title: entry.title,
                  type: 'youtube',
                  youtubeId: entry.videoId,
                  advancePolicy: 'manual',
                  enabled: true,
                })
              }
              onNotify={notify}
            />
          )}

          {activeModule === 'presentaciones' && (
            <PresentacionesView
              liveState={liveState}
              assets={assets}
              slides={slides}
              onRefreshAssets={async () => setAssets(await window.jaProyecciones.listAssets())}
              onRefreshSlides={async () => setSlides(await window.jaProyecciones.listSlides())}
              onSaveSlide={async (s) => {
                await window.jaProyecciones.saveSlide(s);
                setSlides(await window.jaProyecciones.listSlides());
              }}
              onDeleteSlide={async (id) => {
                await window.jaProyecciones.deleteSlide(id);
                setSlides(await window.jaProyecciones.listSlides());
              }}
              onPrepareScene={handlePrepareScene}
              onPublishScene={handlePublishScene}
              onAddPdfPageToProgram={({ assetId, title, pageNumber }) =>
                void appendCueToActiveProgram({
                  title,
                  type: 'pdf-page',
                  pdfAssetId: assetId,
                  assetId,
                  pdfPage: pageNumber,
                  advancePolicy: 'manual',
                  enabled: true,
                })
              }
              onNotify={notify}
            />
          )}

          {activeModule === 'captura' && (
            <CapturaView
              liveState={liveState}
              onPrepareScene={handlePrepareScene}
              onPublishScene={handlePublishScene}
              onNotify={notify}
            />
          )}

          {activeModule === 'fondos' && (
            <FondosView
              settings={settings}
              assets={assets}
              onRefreshAssets={async () => setAssets(await window.jaProyecciones.listAssets())}
              onUpdateSettings={async (patch) => {
                setSettings(await window.jaProyecciones.updateSettings(patch));
              }}
              onPrepareScene={handlePrepareScene}
              onPublishScene={handlePublishScene}
              onNotify={notify}
            />
          )}

          {activeModule === 'listas' && (
            <ListasView
              playlists={playlists}
              activePlaylistId={activePlaylist?.id ?? null}
              liveState={liveState}
              onSelectPlaylist={setActivePlaylistId}
              onSavePlaylist={async (pl) => {
                await window.jaProyecciones.savePlaylist(pl);
                setPlaylists(await window.jaProyecciones.listPlaylists());
              }}
              onDeletePlaylist={async (id) => {
                await window.jaProyecciones.deletePlaylist(id);
                const list = await window.jaProyecciones.listPlaylists();
                setPlaylists(list);
                if (activePlaylistId === id) setActivePlaylistId(list[0]?.id ?? null);
              }}
              onNotify={notify}
            />
          )}

          {activeModule === 'plantillas' && (
            <PlantillasView
              settings={settings}
              assets={assets}
              customTemplates={customTemplates}
              initialTab={plantillasTab}
              initialMinistry={plantillasMinistry}
              onRefreshAssets={async () => setAssets(await window.jaProyecciones.listAssets())}
              onSaveCustomTemplate={async (tpl) => {
                const saved = await window.jaProyecciones.saveCustomTemplate(tpl);
                setCustomTemplates(await window.jaProyecciones.listCustomTemplates());
                return saved;
              }}
              onDeleteCustomTemplate={async (id) => {
                await window.jaProyecciones.deleteCustomTemplate(id);
                setCustomTemplates(await window.jaProyecciones.listCustomTemplates());
              }}
              onOpenMinistryManager={() => setMinistryManagerOpen(true)}
              onPrepareScene={handlePrepareScene}
              onPublishScene={handlePublishScene}
              onAddTemplateToProgram={(tpl) =>
                void appendCueToActiveProgram({
                  title: tpl.title,
                  type: 'text',
                  manualText: tpl,
                  advancePolicy: 'manual',
                  enabled: true,
                })
              }
              onOpenManualPage={handleOpenManualPage}
              onNotify={notify}
            />
          )}

          {activeModule === 'ideales' && (
            <IdealesView
              settings={settings}
              assets={assets}
              customTemplates={customTemplates}
              onRefreshAssets={async () => setAssets(await window.jaProyecciones.listAssets())}
              onUpdateSettings={async (patch) => {
                setSettings(await window.jaProyecciones.updateSettings(patch));
              }}
              onSaveCustomTemplate={async (tpl) => {
                await window.jaProyecciones.saveCustomTemplate(tpl);
                setCustomTemplates(await window.jaProyecciones.listCustomTemplates());
              }}
              onPrepareScene={handlePrepareScene}
              onPublishScene={handlePublishScene}
              onPlaySoloAudio={({ assetId, mediaUrl, title }) => {
                void window.jaProyecciones.controlSoloAudio({
                  action: 'load',
                  assetId,
                  mediaUrl,
                  title,
                });
                notify(`Solo audio: ${title}`);
              }}
              onAddIdealToProgram={(tpl) =>
                void appendCueToActiveProgram({
                  title: tpl.title,
                  type: 'text',
                  manualText: tpl,
                  advancePolicy: 'manual',
                  enabled: true,
                })
              }
              onAddAssetToProgram={(asset) =>
                void appendCueToActiveProgram({
                  title: asset.displayName,
                  type: asset.mediaType === 'audio' ? 'audio' : 'asset',
                  assetId: asset.id,
                  advancePolicy: 'manual',
                  enabled: true,
                })
              }
              onOpenPlantillasIdeales={() => {
                setPlantillasTab('ideales-umse');
                setActiveModule('plantillas');
              }}
              onOpenMinistryManager={() => setMinistryManagerOpen(true)}
              onNotify={notify}
            />
          )}

          {activeModule === 'honores' && (
            <HonoresView
              assets={assets}
              assetsById={assetsById}
              onRefreshAssets={async () => setAssets(await window.jaProyecciones.listAssets())}
              onPrepareScene={handlePrepareScene}
              onPublishScene={handlePublishScene}
              onPlaySoloAudio={({ assetId, mediaUrl, title }) => {
                void window.jaProyecciones.controlSoloAudio({
                  action: 'load',
                  assetId,
                  mediaUrl,
                  title,
                });
                notify(`Solo audio (marcha): ${title}`);
              }}
              onOpenManualPage={handleOpenManualPage}
              onNotify={notify}
            />
          )}

          {(activeModule === 'ceremonias' || activeModule === 'programas') && (
            <CeremoniasView
              mode={activeModule}
              programs={programs}
              activeProgram={activeProgram}
              assets={assets}
              candidates={candidates}
              onSelectProgram={(id) => {
                void window.jaProyecciones.setSelection({ activeProgramId: id });
              }}
              onSaveProgram={async (prog) => {
                await window.jaProyecciones.saveProgram(prog);
                setPrograms(await window.jaProyecciones.listPrograms());
              }}
              onDeleteProgram={async (id) => {
                await window.jaProyecciones.deleteProgram(id);
                setPrograms(await window.jaProyecciones.listPrograms());
              }}
              onDuplicateProgram={async (id) => {
                const copy = await window.jaProyecciones.duplicateProgram(id);
                setPrograms(await window.jaProyecciones.listPrograms());
                void window.jaProyecciones.setSelection({ activeProgramId: copy.id });
              }}
              onOpenManualPage={handleOpenManualPage}
              onNotify={notify}
            />
          )}

          {activeModule === 'aspirantes' && (
            <AspirantesView
              liveState={liveState}
              activeProgram={activeProgram}
              candidates={candidates}
              assetsById={assetsById}
              onRefreshCandidates={async () => {
                const [cands, asList] = await Promise.all([
                  window.jaProyecciones.listCandidates(),
                  window.jaProyecciones.listAssets(),
                ]);
                setCandidates(cands);
                setAssets(asList);
              }}
              onPrepareScene={handlePrepareScene}
              onPublishScene={handlePublishScene}
              onNotify={notify}
            />
          )}

          {activeModule === 'manual' && (
            <ManualView
              manualPdfUrl={appInfo?.manualPdfUrl ?? null}
              pageNumber={manualPage}
              onPageChange={setManualPage}
            />
          )}

          {activeModule === 'inicio' && (
            <InicioView
              liveState={liveState}
              assets={assets}
              hymnalItems={hymnalItems}
              bibleVersions={bibleVersions}
              programs={programs}
              playlists={playlists}
              appInfo={appInfo}
              onRefreshAll={loadAll}
              onNotify={notify}
              onNavigate={(mod) => {
                if (mod === 'configuracion') {
                  void window.jaProyecciones.openSettingsWindow();
                } else {
                  setActiveModule(mod);
                }
              }}
            />
          )}

          {activeModule === 'configuracion' && (
            <ConfiguracionView
              settings={settings}
              liveState={liveState}
              bibleVersions={bibleVersions}
              diagnostics={diagnostics}
              appInfo={appInfo}
              onUpdateSettings={async (patch) => {
                setSettings(await window.jaProyecciones.updateSettings(patch));
              }}
              onRefreshAll={loadAll}
              onNotify={notify}
            />
          )}
            </>
          )}
          </Suspense>
        </main>
        </div>

        {/* Right Fixed Queue Panel (Programa de culto / Lista musical) */}
        {!queueCollapsed && (
          <SideQueuePanel
            activeTab={queueTab}
            onTabChange={setQueueTab}
            liveState={liveState}
            programs={programs}
            activeProgram={activeProgram}
            playlists={playlists}
            activePlaylist={activePlaylist}
            onSelectProgram={(id) =>
              void window.jaProyecciones.setSelection({ activeProgramId: id || null })
            }
            onSelectPlaylist={setActivePlaylistId}
            onOpenManualPage={handleOpenManualPage}
            onOpenModule={(mod) => setActiveModule(mod)}
            onSavePlaylist={async (pl) => {
              await window.jaProyecciones.savePlaylist(pl);
              setPlaylists(await window.jaProyecciones.listPlaylists());
            }}
            onSaveProgram={async (prog) => {
              await window.jaProyecciones.saveProgram(prog);
              setPrograms(await window.jaProyecciones.listPrograms());
            }}
            onDropItemToProgram={handleDropItemToProgram}
            onDropItemToPlaylist={handleDropItemToPlaylist}
            sceneCtx={{
              assetsById,
              slidesById,
              candidatesById,
              songsById,
              hymnalItemsById,
              allCandidates: activeProgram
                ? candidates.filter((c) => c.eventId === activeProgram.id)
                : [],
              defaultAspectFit: settings.defaultAspectFit,
            }}
            onPrepareScene={handlePrepareScene}
            onPublishScene={handlePublishScene}
            onStepProgramCue={handleStepProgramCue}
          />
        )}
      </div>

      {/* 4. SINGLE PERSISTENT SOLO AUDIO FOOTER BAR */}
      <SoloAudioFooterBar
        liveState={liveState}
        bgmFadeMs={settings.bgmFadeMs}
        onFadeOutSoloAudio={() => {
          setSoloFadeOutSeq((s) => s + 1);
          notify(`Bajando suavemente Solo audio (${Math.max(250, settings.bgmFadeMs)} ms)...`);
        }}
        onStopAllAudio={() => {
          void window.jaProyecciones.stopAllAudio();
          notify('Todo el audio detenido.');
        }}
      />

      {commandPaletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            open={commandPaletteOpen}
            onClose={() => setCommandPaletteOpen(false)}
            settings={settings}
            hymnalItems={hymnalItems}
            assets={assets}
            slides={slides}
            customTemplates={customTemplates}
            bibleVersions={bibleVersions}
            bibleStyles={bibleStyles}
            onPrepareScene={handlePrepareScene}
            onPublishScene={handlePublishScene}
            onPlaySoloAudio={({ assetId, mediaUrl, title }) => {
              void window.jaProyecciones.controlSoloAudio({
                action: 'load',
                assetId,
                mediaUrl,
                title,
              });
              notify(`Solo audio: ${title}`);
            }}
            onNotify={notify}
          />
        </Suspense>
      )}

      {/* Live Non-Blocking Progress Overlay Banner (USB imports / folder scans / portable sync) */}
      {opProgress?.active && (
        <div
          style={{
            position: 'fixed',
            top: 48,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 9999,
            width: 'min(540px, 92vw)',
            background: '#0F2A4A',
            border: '1.5px solid var(--accent-gold)',
            borderRadius: 10,
            padding: '10px 14px',
            boxShadow: '0 10px 30px rgba(0,0,0,0.6)',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div className="between" style={{ fontSize: 12.5 }}>
            <strong style={{ color: 'var(--accent-gold)' }}>⏳ {opProgress.title}</strong>
            <span className="mono" style={{ fontWeight: 700 }}>
              {opProgress.percent !== null ? `${opProgress.percent}%` : '...'}
            </span>
          </div>
          <div
            style={{
              width: '100%',
              height: 8,
              borderRadius: 99,
              background: '#071B35',
              overflow: 'hidden',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div
              style={{
                width: `${opProgress.percent ?? 40}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #FFC400, #40C98A)',
                transition: 'width 180ms ease',
              }}
            />
          </div>
          <div
            className="muted"
            style={{
              fontSize: 11,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {opProgress.detail}
          </div>
        </div>
      )}

      {remoteModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9990,
            background: 'rgba(4, 13, 27, 0.78)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 18,
          }}
          onClick={() => setRemoteModalOpen(false)}
        >
          <div
            style={{
              width: 'min(94vw, 660px)',
              maxHeight: '88vh',
              overflowY: 'auto',
              background: 'var(--bg-app)',
              border: '1px solid rgba(255, 209, 0, 0.45)',
              borderRadius: 14,
              padding: 14,
              boxShadow: '0 22px 54px rgba(0, 0, 0, 0.65)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <Suspense fallback={<div style={{ padding: 16, fontSize: 12 }}>Cargando control remoto...</div>}>
              <RemoteControlPanel
                compact
                onNotify={notify}
                onClose={() => setRemoteModalOpen(false)}
              />
            </Suspense>
          </div>
        </div>
      )}

      {ministryManagerOpen && (
        <Suspense fallback={null}>
          <MinistryManagerModal
            open={ministryManagerOpen}
            onClose={() => setMinistryManagerOpen(false)}
            settings={settings}
            onUpdateSettings={async (patch) => {
              setSettings(await window.jaProyecciones.updateSettings(patch));
            }}
            onReassignDeletedMinistry={handleReassignDeletedMinistry}
            onSelectPinnedMinistry={(mId) => setActivePinnedMinistryId(mId)}
            onNotify={notify}
          />
        </Suspense>
      )}

      {toast && <div className="toast-pill">{toast}</div>}
    </div>
  );
};
