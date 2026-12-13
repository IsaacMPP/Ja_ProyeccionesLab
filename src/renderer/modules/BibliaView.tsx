// =============================================================================
// JA PROYECCIONES LAB — Módulo Biblia (BIB-01 a BIB-07)
// Lista y Cuadrícula, rango continuo (Shift+clic), Editor de apariencia completo
// con imagen directa + Aplicar a Programa, Seguir en Programa seguro y flechas ←/→
// =============================================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Asset,
  BibleStyleConfig,
  BibleVerse,
  BibleVersion,
  LiveState,
  ScenePayload,
} from '../../shared/types';
import { DEFAULT_BIBLE_STYLE, isEditableElement, normalizeSearchText } from '../../shared/utils';
import { buildSceneFromBible } from '../sceneBuilder';
import { endDragItem, startDragItem } from '../dragPayload';

interface BookVisualMeta {
  abbr: string;
  bg: string;
  text: string;
  border: string;
  testament: 'AT' | 'NT';
}

const CAT_COLORS = {
  pentateuch: { bg: '#3B1622', text: '#F26B6B', border: '#DC2626' },
  historical: { bg: '#2B2318', text: '#E9AE63', border: '#D97706' },
  poetic: { bg: '#26183D', text: '#B983FF', border: '#9333EA' },
  prophets: { bg: '#112E22', text: '#4ADE80', border: '#16A34A' },
  gospels: { bg: '#112B45', text: '#60B5FA', border: '#0284C7' },
  epistles: { bg: '#2B2C16', text: '#F2D64B', border: '#CA8A04' },
  revelation: { bg: '#2E1745', text: '#C98CFF', border: '#A855F7' },
  deutero: { bg: '#1A2B36', text: '#7DD3FC', border: '#0891B2' },
};

const BOOK_META_TABLE: Record<string, { abbr: string; cat: keyof typeof CAT_COLORS; t: 'AT' | 'NT' }> = {
  genesis: { abbr: 'GEN', cat: 'pentateuch', t: 'AT' },
  exodo: { abbr: 'EXO', cat: 'pentateuch', t: 'AT' },
  levitico: { abbr: 'LEV', cat: 'pentateuch', t: 'AT' },
  numeros: { abbr: 'NUM', cat: 'pentateuch', t: 'AT' },
  deuteronomio: { abbr: 'DEU', cat: 'pentateuch', t: 'AT' },
  josue: { abbr: 'JOS', cat: 'historical', t: 'AT' },
  jueces: { abbr: 'JUE', cat: 'historical', t: 'AT' },
  rut: { abbr: 'RUT', cat: 'historical', t: 'AT' },
  '1 samuel': { abbr: '1SA', cat: 'historical', t: 'AT' },
  '2 samuel': { abbr: '2SA', cat: 'historical', t: 'AT' },
  '1 reyes': { abbr: '1RE', cat: 'historical', t: 'AT' },
  '2 reyes': { abbr: '2RE', cat: 'historical', t: 'AT' },
  '1 cronicas': { abbr: '1CR', cat: 'historical', t: 'AT' },
  '2 cronicas': { abbr: '2CR', cat: 'historical', t: 'AT' },
  esdras: { abbr: 'ESD', cat: 'historical', t: 'AT' },
  nehemias: { abbr: 'NEH', cat: 'historical', t: 'AT' },
  ester: { abbr: 'EST', cat: 'historical', t: 'AT' },
  job: { abbr: 'JOB', cat: 'poetic', t: 'AT' },
  salmos: { abbr: 'SAL', cat: 'poetic', t: 'AT' },
  proverbios: { abbr: 'PRO', cat: 'poetic', t: 'AT' },
  eclesiastes: { abbr: 'ECL', cat: 'poetic', t: 'AT' },
  cantares: { abbr: 'CNT', cat: 'poetic', t: 'AT' },
  'cantar de los cantares': { abbr: 'CNT', cat: 'poetic', t: 'AT' },
  isaias: { abbr: 'ISA', cat: 'prophets', t: 'AT' },
  jeremias: { abbr: 'JER', cat: 'prophets', t: 'AT' },
  lamentaciones: { abbr: 'LAM', cat: 'prophets', t: 'AT' },
  ezequiel: { abbr: 'EZE', cat: 'prophets', t: 'AT' },
  daniel: { abbr: 'DAN', cat: 'prophets', t: 'AT' },
  oseas: { abbr: 'OSE', cat: 'prophets', t: 'AT' },
  joel: { abbr: 'JOL', cat: 'prophets', t: 'AT' },
  amos: { abbr: 'AMO', cat: 'prophets', t: 'AT' },
  abdias: { abbr: 'ABD', cat: 'prophets', t: 'AT' },
  jonas: { abbr: 'JON', cat: 'prophets', t: 'AT' },
  miqueas: { abbr: 'MIQ', cat: 'prophets', t: 'AT' },
  nahum: { abbr: 'NAH', cat: 'prophets', t: 'AT' },
  habacuc: { abbr: 'HAB', cat: 'prophets', t: 'AT' },
  sofonias: { abbr: 'SOF', cat: 'prophets', t: 'AT' },
  hageo: { abbr: 'HAG', cat: 'prophets', t: 'AT' },
  zacarias: { abbr: 'ZAC', cat: 'prophets', t: 'AT' },
  malaquias: { abbr: 'MAL', cat: 'prophets', t: 'AT' },
  mateo: { abbr: 'MAT', cat: 'gospels', t: 'NT' },
  marcos: { abbr: 'MAR', cat: 'gospels', t: 'NT' },
  lucas: { abbr: 'LUC', cat: 'gospels', t: 'NT' },
  juan: { abbr: 'JUA', cat: 'gospels', t: 'NT' },
  hechos: { abbr: 'HCH', cat: 'gospels', t: 'NT' },
  romanos: { abbr: 'ROM', cat: 'epistles', t: 'NT' },
  '1 corintios': { abbr: '1CO', cat: 'epistles', t: 'NT' },
  '2 corintios': { abbr: '2CO', cat: 'epistles', t: 'NT' },
  galatas: { abbr: 'GAL', cat: 'epistles', t: 'NT' },
  efesios: { abbr: 'EFE', cat: 'epistles', t: 'NT' },
  filipenses: { abbr: 'FIL', cat: 'epistles', t: 'NT' },
  colosenses: { abbr: 'COL', cat: 'epistles', t: 'NT' },
  '1 tesalonicenses': { abbr: '1TS', cat: 'epistles', t: 'NT' },
  '2 tesalonicenses': { abbr: '2TS', cat: 'epistles', t: 'NT' },
  '1 timoteo': { abbr: '1TI', cat: 'epistles', t: 'NT' },
  '2 timoteo': { abbr: '2TI', cat: 'epistles', t: 'NT' },
  tito: { abbr: 'TIT', cat: 'epistles', t: 'NT' },
  filemon: { abbr: 'FLM', cat: 'epistles', t: 'NT' },
  hebreos: { abbr: 'HEB', cat: 'epistles', t: 'NT' },
  santiago: { abbr: 'STG', cat: 'epistles', t: 'NT' },
  '1 pedro': { abbr: '1PE', cat: 'epistles', t: 'NT' },
  '2 pedro': { abbr: '2PE', cat: 'epistles', t: 'NT' },
  '1 juan': { abbr: '1JN', cat: 'epistles', t: 'NT' },
  '2 juan': { abbr: '2JN', cat: 'epistles', t: 'NT' },
  '3 juan': { abbr: '3JN', cat: 'epistles', t: 'NT' },
  judas: { abbr: 'JUD', cat: 'epistles', t: 'NT' },
  apocalipsis: { abbr: 'APO', cat: 'revelation', t: 'NT' },
};

function getBookVisualMeta(bookName: string): BookVisualMeta {
  const norm = normalizeSearchText(bookName);
  const direct = BOOK_META_TABLE[norm];
  if (direct) {
    const c = CAT_COLORS[direct.cat];
    return { abbr: direct.abbr, ...c, testament: direct.t };
  }
  const cleanWords = norm.replace(/[^\w\s]/g, '').split(/\s+/).filter(Boolean);
  const abbr =
    cleanWords.length >= 2 && /^\d+$/.test(cleanWords[0])
      ? `${cleanWords[0]}${cleanWords[1].slice(0, 2)}`.toUpperCase()
      : norm.replace(/\s+/g, '').slice(0, 3).toUpperCase();
  return { abbr, ...CAT_COLORS.deutero, testament: 'AT' };
}

interface Props {
  liveState: LiveState;
  bibleVersions: BibleVersion[];
  bibleStyles: BibleStyleConfig[];
  activeBibleStyleId?: string | null;
  savedActiveBibleStyle?: BibleStyleConfig | null;
  backgroundAssets: Asset[];
  onRefreshBible: () => Promise<void>;
  onRefreshAssets: () => Promise<void>;
  onSaveBibleStyle: (style: BibleStyleConfig) => Promise<void>;
  onDeleteBibleStyle: (id: string) => Promise<void>;
  onPersistActiveBibleStyle: (style: BibleStyleConfig) => Promise<void>;
  onPrepareScene: (scene: ScenePayload) => void;
  onPublishScene: (scene: ScenePayload) => void;
  onAddBibleToProgram?: (opts: {
    reference: string;
    text: string;
    versionName: string;
    style: BibleStyleConfig;
  }) => void;
  onNotify: (msg: string) => void;
}

const NT_BOOKS = new Set([
  'mateo', 'marcos', 'lucas', 'juan', 'hechos', 'romanos',
  '1 corintios', '2 corintios', 'gálatas', 'galatas', 'efesios', 'filipenses', 'colosenses',
  '1 tesalonicenses', '2 tesalonicenses', '1 timoteo', '2 timoteo', 'tito', 'filemón', 'filemon',
  'hebreos', 'santiago', '1 pedro', '2 pedro', '1 juan', '2 juan', '3 juan', 'judas', 'apocalipsis',
]);

export const BibliaView: React.FC<Props> = ({
  liveState,
  bibleVersions,
  bibleStyles,
  activeBibleStyleId,
  savedActiveBibleStyle,
  backgroundAssets,
  onRefreshBible,
  onRefreshAssets,
  onSaveBibleStyle,
  onDeleteBibleStyle,
  onPersistActiveBibleStyle,
  onPrepareScene,
  onPublishScene,
  onAddBibleToProgram,
  onNotify,
}) => {
  const [selectedVersionId, setSelectedVersionId] = useState<string>(bibleVersions[0]?.id ?? '');
  const [books, setBooks] = useState<string[]>([]);
  const [testament, setTestament] = useState<'all' | 'AT' | 'NT'>('all');
  const [layoutMode, setLayoutMode] = useState<'list' | 'grid'>('grid');
  const [selectedBook, setSelectedBook] = useState<string>('');
  const [chapters, setChapters] = useState<number[]>([]);
  const [selectedChapter, setSelectedChapter] = useState<number>(1);
  const [verses, setVerses] = useState<BibleVerse[]>([]);
  const [selectedVerseIdx, setSelectedVerseIdx] = useState<number>(0);
  const [rangeEndIdx, setRangeEndIdx] = useState<number | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<BibleVerse[] | null>(null);
  const [recentRefs, setRecentRefs] = useState<{ label: string; scene: ScenePayload }[]>([]);

  // BIB-06: Safe Follow Mode — automatically arms whenever a Bible verse is projected
  // (whether via BibliaView's button OR via top Control Bridge "Proyectar / F9"!)
  // Operator can toggle it OFF anytime to browse privately in Preview.
  const [followArmed, setFollowArmed] = useState(false);
  const [followAuthorizedTargets, setFollowAuthorizedTargets] = useState<string>('');
  const [hasProjectedInSession, setHasProjectedInSession] = useState(false);
  const [showStyleEditor, setShowStyleEditor] = useState(false);
  const lastLiveBibleIdRef = useRef<string | null>(null);

  const resolveStoredBibleStyle = (): BibleStyleConfig => {
    if (savedActiveBibleStyle) {
      return { ...DEFAULT_BIBLE_STYLE, ...savedActiveBibleStyle };
    }
    if (activeBibleStyleId) {
      const byId = bibleStyles.find((s) => s.id === activeBibleStyleId);
      if (byId) return { ...DEFAULT_BIBLE_STYLE, ...byId };
    }
    const firstCustom = bibleStyles.find((s) => s.id !== DEFAULT_BIBLE_STYLE.id);
    if (firstCustom) return { ...DEFAULT_BIBLE_STYLE, ...firstCustom };
    return bibleStyles[0]
      ? { ...DEFAULT_BIBLE_STYLE, ...bibleStyles[0] }
      : { ...DEFAULT_BIBLE_STYLE };
  };

  const hasLocalStyleEditRef = useRef(false);
  const stylePersistTimerRef = useRef<number | null>(null);
  const [activeStyle, setActiveStyle] = useState<BibleStyleConfig>(resolveStoredBibleStyle);

  // Hydrate persisted Bible theme/BG once SQLite finishes loading asynchronously on startup
  useEffect(() => {
    if (hasLocalStyleEditRef.current) return;
    const stored = resolveStoredBibleStyle();
    setActiveStyle(stored);
  }, [savedActiveBibleStyle, activeBibleStyleId, bibleStyles]);

  useEffect(() => {
    return () => {
      if (stylePersistTimerRef.current !== null) {
        window.clearTimeout(stylePersistTimerRef.current);
      }
    };
  }, []);

  // Manual fallback
  const [manualRef, setManualRef] = useState('');
  const [manualVersion, setManualVersion] = useState('Versión autorizada local');
  const [manualText, setManualText] = useState('');

  // Auto-detect when user projects a Bible verse from ANY Proyectar button / F9 -> arm Seguir en Programa!
  const targetsSig = liveState.selectedTargetOutputIds.join(',');
  const inspectedOut = liveState.outputs.find((o) => o.id === liveState.inspectedOutputId);
  const liveBibleSceneId =
    inspectedOut?.scene?.type === 'bible' ? inspectedOut.scene.id : null;

  useEffect(() => {
    if (liveBibleSceneId && liveBibleSceneId !== lastLiveBibleIdRef.current) {
      lastLiveBibleIdRef.current = liveBibleSceneId;
      setHasProjectedInSession(true);
      if (!liveState.outputsLocked) {
        setFollowArmed(true);
        setFollowAuthorizedTargets(targetsSig);
      }
    } else if (!liveBibleSceneId) {
      lastLiveBibleIdRef.current = null;
    }
  }, [liveBibleSceneId, liveState.outputsLocked, targetsSig]);

  // Disarm Follow Mode automatically when outputs lock or target set changes (BIB-06 / A-BIB-05)
  useEffect(() => {
    if (followArmed) {
      if (liveState.outputsLocked) {
        setFollowArmed(false);
        onNotify('Seguimiento en Programa desarmado: salidas bloqueadas.');
      } else if (followAuthorizedTargets && followAuthorizedTargets !== targetsSig) {
        setFollowArmed(false);
        onNotify('Seguimiento en Programa desarmado: cambiaron los destinos seleccionados.');
      }
    }
  }, [liveState.outputsLocked, targetsSig, followArmed, followAuthorizedTargets, onNotify]);

  useEffect(() => {
    if (!selectedVersionId && bibleVersions.length > 0) {
      setSelectedVersionId(bibleVersions[0].id);
    } else if (selectedVersionId && !bibleVersions.some((v) => v.id === selectedVersionId)) {
      setSelectedVersionId(bibleVersions[0]?.id ?? '');
    }
  }, [bibleVersions, selectedVersionId]);

  const currentVersion = useMemo(
    () => bibleVersions.find((v) => v.id === selectedVersionId) ?? null,
    [bibleVersions, selectedVersionId]
  );

  useEffect(() => {
    if (!selectedVersionId) {
      setBooks([]);
      setSelectedBook('');
      setChapters([]);
      setVerses([]);
      return;
    }
    void window.jaProyecciones.getBibleBooks(selectedVersionId).then((bList) => {
      setBooks(bList);
      if (bList.length > 0 && !bList.includes(selectedBook)) {
        setSelectedBook(bList[0]);
      }
    });
  }, [selectedVersionId]);

  useEffect(() => {
    if (!selectedVersionId || !selectedBook) {
      setChapters([]);
      return;
    }
    void window.jaProyecciones.getBibleChapters(selectedVersionId, selectedBook).then((chs) => {
      setChapters(chs);
      if (chs.length > 0 && !chs.includes(selectedChapter)) {
        setSelectedChapter(chs[0]);
      }
    });
  }, [selectedVersionId, selectedBook]);

  const pendingVerseIdxRef = useRef<number | null>(null);

  useEffect(() => {
    if (!selectedVersionId || !selectedBook || !selectedChapter) {
      setVerses([]);
      return;
    }
    let cancelled = false;
    void window.jaProyecciones
      .getBibleChapter(selectedVersionId, selectedBook, selectedChapter)
      .then((vs) => {
        if (cancelled) return;
        setVerses(vs);
        const targetIdx =
          pendingVerseIdxRef.current !== null
            ? Math.max(0, Math.min(vs.length - 1, pendingVerseIdxRef.current))
            : 0;
        pendingVerseIdxRef.current = null;
        setSelectedVerseIdx(targetIdx);
        setRangeEndIdx(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedVersionId, selectedBook, selectedChapter]);

  const filteredBooks = useMemo(() => {
    if (testament === 'all') return books;
    return books.filter((b) => {
      const isNt = NT_BOOKS.has(b.toLowerCase());
      return testament === 'NT' ? isNt : !isNt;
    });
  }, [books, testament]);

  const buildVerseGroupScene = useCallback(
    (
      verseList: BibleVerse[],
      startIdx: number,
      endIdxOverride: number | null,
      styleToUse: BibleStyleConfig
    ): ScenePayload | null => {
      if (verseList.length === 0) return null;
      const sIdx = Math.max(0, Math.min(startIdx, verseList.length - 1));
      const eIdx =
        endIdxOverride !== null
          ? Math.max(sIdx, Math.min(endIdxOverride, verseList.length - 1))
          : Math.min(verseList.length - 1, sIdx + (styleToUse.versesPerSlide || 1) - 1);

      const chunk = verseList.slice(sIdx, eIdx + 1);
      if (chunk.length === 0) return null;
      const first = chunk[0];
      const last = chunk[chunk.length - 1];
      const ref =
        chunk.length === 1
          ? `${first.book} ${first.chapter}:${first.verse}`
          : `${first.book} ${first.chapter}:${first.verse}-${last.verse}`;
      const text =
        chunk.length === 1
          ? first.text
          : chunk.map((v) => `${v.verse} ${v.text}`).join(' ');

      return buildSceneFromBible({
        reference: ref,
        versionName: currentVersion?.abbreviation || currentVersion?.name || 'Biblia',
        text,
        slideIndex: sIdx,
        totalSlides: verseList.length,
        style: styleToUse,
      });
    },
    [currentVersion]
  );

  const activeVerseList = searchResults ?? verses;

  // BIB-05: Updating style immediately updates Vista Previa ONLY (never Programa!)
  // AND auto-persists activeBibleStyle to SQLite so BG/settings survive restarts and apply on Mobile Remote.
  const updateStyleDraft = (patch: Partial<BibleStyleConfig>, immediatePersist = false) => {
    hasLocalStyleEditRef.current = true;
    const next = { ...activeStyle, ...patch };
    setActiveStyle(next);
    const scene = buildVerseGroupScene(activeVerseList, selectedVerseIdx, rangeEndIdx, next);
    if (scene) onPrepareScene(scene);

    if (stylePersistTimerRef.current !== null) {
      window.clearTimeout(stylePersistTimerRef.current);
      stylePersistTimerRef.current = null;
    }
    if (immediatePersist) {
      void onPersistActiveBibleStyle(next);
    } else {
      stylePersistTimerRef.current = window.setTimeout(() => {
        stylePersistTimerRef.current = null;
        void onPersistActiveBibleStyle(next);
      }, 280);
    }
  };

  // BIB-06: Click NEVER publishes — always prepares privately in Vista Previa!
  const handleSelectVerseClick = (idx: number, shiftKey: boolean) => {
    if (shiftKey && !searchResults) {
      const lo = Math.min(selectedVerseIdx, idx);
      const hi = Math.max(selectedVerseIdx, idx);
      setSelectedVerseIdx(lo);
      setRangeEndIdx(hi);
      const scene = buildVerseGroupScene(activeVerseList, lo, hi, activeStyle);
      if (scene) onPrepareScene(scene);
      return;
    }
    setSelectedVerseIdx(idx);
    setRangeEndIdx(null);
    const scene = buildVerseGroupScene(activeVerseList, idx, null, activeStyle);
    if (scene) onPrepareScene(scene);
  };

  const handleExplicitPublishVerse = (idx: number, endOverride: number | null = rangeEndIdx) => {
    const scene = buildVerseGroupScene(activeVerseList, idx, endOverride, activeStyle);
    if (!scene) return;
    onPrepareScene(scene);
    onPublishScene(scene);
    setHasProjectedInSession(true);
    setFollowArmed(true);
    setFollowAuthorizedTargets(targetsSig);
    setRecentRefs((prev) =>
      [{ label: scene.bible?.reference ?? scene.label, scene }, ...prev.filter((r) => r.label !== (scene.bible?.reference ?? scene.label))].slice(0, 8)
    );
  };

  // BIB-06: Unified Anterior/Siguiente for buttons AND ←/→ keys (crosses chapters & books safely!)
  const handleStepVerse = useCallback(
    async (direction: 'prev' | 'next') => {
      if (activeVerseList.length === 0) return;
      const step = rangeEndIdx !== null ? rangeEndIdx - selectedVerseIdx + 1 : activeStyle.versesPerSlide || 1;

      if (!searchResults && selectedVersionId && selectedBook) {
        if (direction === 'next' && selectedVerseIdx + step >= verses.length) {
          const nextChapIdx = chapters.indexOf(selectedChapter) + 1;
          if (nextChapIdx >= 0 && nextChapIdx < chapters.length) {
            const nextChap = chapters[nextChapIdx];
            const nextVs = await window.jaProyecciones.getBibleChapter(selectedVersionId, selectedBook, nextChap);
            setSelectedChapter(nextChap);
            setVerses(nextVs);
            setSelectedVerseIdx(0);
            setRangeEndIdx(null);
            const scene = buildVerseGroupScene(nextVs, 0, null, activeStyle);
            if (scene) {
              onPrepareScene(scene);
              if (followArmed) onPublishScene(scene);
            }
            return;
          }
          // Try next book in installed order (never wrap Apocalipsis -> Génesis!)
          const nextBookIdx = books.indexOf(selectedBook) + 1;
          if (nextBookIdx >= 0 && nextBookIdx < books.length) {
            const nextBook = books[nextBookIdx];
            const nextChs = await window.jaProyecciones.getBibleChapters(selectedVersionId, nextBook);
            if (nextChs.length > 0) {
              const nextVs = await window.jaProyecciones.getBibleChapter(selectedVersionId, nextBook, nextChs[0]);
              setSelectedBook(nextBook);
              setChapters(nextChs);
              setSelectedChapter(nextChs[0]);
              setVerses(nextVs);
              setSelectedVerseIdx(0);
              setRangeEndIdx(null);
              const scene = buildVerseGroupScene(nextVs, 0, null, activeStyle);
              if (scene) {
                onPrepareScene(scene);
                if (followArmed) onPublishScene(scene);
              }
              return;
            }
          }
          onNotify('Fin de la Biblia alcanzada (no se salta automáticamente a Génesis).');
          return;
        }

        if (direction === 'prev' && selectedVerseIdx - step < 0) {
          const prevChapIdx = chapters.indexOf(selectedChapter) - 1;
          if (prevChapIdx >= 0) {
            const prevChap = chapters[prevChapIdx];
            const prevVs = await window.jaProyecciones.getBibleChapter(selectedVersionId, selectedBook, prevChap);
            const lastIdx = Math.max(0, prevVs.length - 1);
            pendingVerseIdxRef.current = lastIdx;
            setSelectedChapter(prevChap);
            setVerses(prevVs);
            setSelectedVerseIdx(lastIdx);
            setRangeEndIdx(null);
            const scene = buildVerseGroupScene(prevVs, lastIdx, null, activeStyle);
            if (scene) {
              onPrepareScene(scene);
              if (followArmed) onPublishScene(scene);
            }
            return;
          }
          onNotify('Inicio del libro alcanzado.');
          return;
        }
      }

      const nextIdx =
        direction === 'next'
          ? Math.min(activeVerseList.length - 1, selectedVerseIdx + step)
          : Math.max(0, selectedVerseIdx - step);
      setSelectedVerseIdx(nextIdx);
      setRangeEndIdx(null);
      const scene = buildVerseGroupScene(activeVerseList, nextIdx, null, activeStyle);
      if (scene) {
        onPrepareScene(scene);
        if (followArmed) onPublishScene(scene);
      }
    },
    [
      activeVerseList,
      rangeEndIdx,
      selectedVerseIdx,
      activeStyle,
      searchResults,
      selectedVersionId,
      selectedBook,
      verses.length,
      chapters,
      selectedChapter,
      books,
      followArmed,
      buildVerseGroupScene,
      onPublishScene,
      onPrepareScene,
      onNotify,
    ]
  );

  // Unified ←/→ keyboard navigation strictly blocked in inputs/search/editors (BIB-06 / CORE-05)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (isEditableElement(document.activeElement)) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        void handleStepVerse('next');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        void handleStepVerse('prev');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleStepVerse]);

  const clearSearch = useCallback(() => {
    setSearchQuery('');
    setSearchResults(null);
    setSelectedVerseIdx(0);
    setRangeEndIdx(null);
  }, []);

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selectedVersionId) return;
    const q = searchQuery.trim();
    if (!q) {
      clearSearch();
      return;
    }
    const found = await window.jaProyecciones.searchBibleVerses({
      versionId: selectedVersionId,
      query: q,
      limit: 120,
    });
    setSearchResults(found);
    setSelectedVerseIdx(0);
    // If the user searched a continuous verse range (e.g. "Juan 3:15-18"), select the full range automatically
    const isSameChapterRange =
      found.length > 1 &&
      found.length <= 20 &&
      /\d+\s*[:.,\s]\s*\d+\s*(?:[-–—]|al|a)\s*\d+/i.test(q) &&
      found.every((v) => v.book === found[0].book && v.chapter === found[0].chapter);
    const autoEndIdx = isSameChapterRange ? found.length - 1 : null;
    setRangeEndIdx(autoEndIdx);
    if (found.length === 0) {
      onNotify(`Sin coincidencias para «${q}». El Programa vigente no fue modificado.`);
    } else {
      // Prepare result privately (NEVER auto-publish on Enter inside search!)
      const firstScene = buildVerseGroupScene(found, 0, autoEndIdx, activeStyle);
      if (firstScene) onPrepareScene(firstScene);
    }
  };

  const handleImportVersion = async () => {
    try {
      const imported = await window.jaProyecciones.importBibleVersionFile();
      if (imported) {
        await onRefreshBible();
        setSelectedVersionId(imported.id);
        onNotify(`Biblia «${imported.abbreviation} — ${imported.name}» importada (${imported.verseCount} versículos).`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo importar la Biblia (versión previa intacta).');
    }
  };

  const handlePickBackgroundImage = async () => {
    const picked = await window.jaProyecciones.pickBackgroundImageFile();
    if (!picked) return;
    await onRefreshAssets();
    updateStyleDraft(
      {
        backgroundType: 'image',
        backgroundAssetId: picked.id,
        backgroundMediaType: picked.mediaType === 'video' ? 'video' : 'image',
      },
      true
    );
    onNotify(
      `${picked.mediaType === 'video' ? 'Video' : 'Imagen'} de fondo «${picked.displayName}» aplicado y guardado como fondo activo de Biblia.`
    );
  };

  const handleApplyStyleToProgram = async () => {
    const previewRef = liveState.previewScene?.bible?.reference;
    if (!previewRef) {
      onNotify('Prepara primero un versículo bíblico en Vista Previa.');
      return;
    }
    const next = await window.jaProyecciones.applyBibleStyleToOutput({
      outputId: liveState.inspectedOutputId,
      reference: previewRef,
      style: activeStyle,
    });
    if (next.lastError) onNotify(next.lastError);
    else onNotify(`Apariencia aplicada a «${previewRef}» en Programa.`);
  };

  return (
    <div className="module-shell">
      {/* FIXED STICKY BIBLE TOOLBAR & SEARCH — NEVER SCROLLS AWAY */}
      <div className="module-sticky-bar">
        <div className="between" style={{ flexWrap: 'wrap', gap: 6 }}>
          <div className="row-wrap" style={{ gap: 6 }}>
            <select
              className="select"
              style={{ padding: '4px 8px', fontSize: 12, maxWidth: 280 }}
              value={selectedVersionId}
              onChange={(e) => {
                setSelectedVersionId(e.target.value);
                clearSearch();
                if (followArmed) {
                  setFollowArmed(false);
                  onNotify('Seguimiento en Programa desarmado al cambiar de traducción.');
                }
              }}
              aria-label="Versión bíblica"
            >
              {bibleVersions.length === 0 && <option value="">Sin versión local importada</option>}
              {bibleVersions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.abbreviation} — {v.name} ({v.verseCount})
                </option>
              ))}
            </select>
            {currentVersion && (
              <button
                className="btn btn-xs btn-danger"
                onClick={async () => {
                  if (!window.confirm(`¿Eliminar vínculo local de «${currentVersion.name}»?`)) return;
                  await window.jaProyecciones.deleteBibleVersion(currentVersion.id);
                  await onRefreshBible();
                  onNotify(`Versión «${currentVersion.abbreviation}» eliminada.`);
                }}
                title="Quitar versión importada"
              >
                ✕
              </button>
            )}
            <button className="btn btn-xs btn-primary" onClick={() => void handleImportVersion()}>
              + Importar Biblias
            </button>
          </div>

          <div className="row-wrap" style={{ gap: 5 }}>
            <div className="segmented" style={{ padding: 1 }}>
              <button
                className={`segmented-btn ${layoutMode === 'grid' ? 'active' : ''}`}
                style={{ padding: '3px 8px', fontSize: 11 }}
                onClick={() => setLayoutMode('grid')}
              >
                Cuadrícula
              </button>
              <button
                className={`segmented-btn ${layoutMode === 'list' ? 'active' : ''}`}
                style={{ padding: '3px 8px', fontSize: 11 }}
                onClick={() => setLayoutMode('list')}
              >
                Lista
              </button>
            </div>
            <button
              className={`btn btn-xs ${showStyleEditor ? 'btn-active-toggle' : ''}`}
              onClick={() => setShowStyleEditor((v) => !v)}
            >
              🎨 Apariencia {showStyleEditor ? '▾' : '▸'}
            </button>
          </div>
        </div>

        {/* Fixed Search + Safe Follow Mode + Navigation */}
        <div className="between" style={{ flexWrap: 'wrap', gap: 6 }}>
          <form onSubmit={(e) => void handleSearch(e)} className="row" style={{ flex: 1, minWidth: 200, gap: 5 }}>
            <div className="search-input-wrap" style={{ flex: 1 }}>
              <span className="search-input-icon">🔍</span>
              <input
                className="input search-input-field"
                placeholder="Buscar cita (Juan 3:15, Juan 3:15-18, Gn 1:1) o palabras... (Esc limpia)"
                value={searchQuery}
                onChange={(e) => {
                  const next = e.target.value;
                  setSearchQuery(next);
                  if (!next.trim() && searchResults !== null) {
                    setSearchResults(null);
                    setSelectedVerseIdx(0);
                    setRangeEndIdx(null);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    clearSearch();
                    (e.currentTarget as HTMLInputElement).blur();
                  }
                }}
              />
              {(searchQuery || searchResults !== null) && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={clearSearch}
                  title="Borrar búsqueda y volver a la vista normal"
                  aria-label="Borrar búsqueda"
                >
                  ✕
                </button>
              )}
            </div>
            <button type="submit" className="btn btn-xs btn-primary" disabled={!selectedVersionId}>
              Buscar
            </button>
            {(searchQuery || searchResults !== null) && (
              <button
                type="button"
                className="btn btn-xs"
                onClick={clearSearch}
                title="Limpiar búsqueda y volver a todos los libros"
              >
                ✕ Limpiar
              </button>
            )}
          </form>

          <div className="row-wrap" style={{ gap: 5 }}>
            <button
              className={`btn btn-xs ${followArmed ? 'btn-live' : ''}`}
              disabled={!hasProjectedInSession || liveState.outputsLocked}
              onClick={() => {
                const next = !followArmed;
                setFollowArmed(next);
                if (next) {
                  setFollowAuthorizedTargets(targetsSig);
                  onNotify('Seguir en Programa ACTIVO: ←/→ avanzan la cita en vivo.');
                } else {
                  onNotify('Seguir en Programa desactivado (←/→ solo navegan Vista Previa).');
                }
              }}
              title={
                !hasProjectedInSession
                  ? 'Proyecta un pasaje primero para poder armar «Seguir en Programa»'
                  : 'Cuando está activo, Anterior/Siguiente/←/→ actualizan Programa en vivo'
              }
            >
              {followArmed ? '● En vivo: ON' : 'Seguir: OFF'}
            </button>

            <button
              className="btn btn-xs"
              disabled={activeVerseList.length === 0}
              onClick={() => void handleStepVerse('prev')}
            >
              ← Ant.
            </button>
            <button
              className="btn btn-xs btn-primary"
              disabled={activeVerseList.length === 0}
              onClick={() => void handleStepVerse('next')}
            >
              Sig. →
            </button>
          </div>
        </div>

        {/* Recent Passages Chips */}
        {recentRefs.length > 0 && (
          <div className="row-wrap" style={{ gap: 4 }}>
            <span className="muted" style={{ fontSize: 10.5 }}>Recientes:</span>
            {recentRefs.map((r) => (
              <button
                key={r.label}
                className="btn btn-xs"
                onClick={() => onPrepareScene(r.scene)}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* SCROLLABLE BIBLE CONTENT AREA */}
      <div className="module-scroll-area">

      {/* BIB-05 Complete Visual Appearance Editor */}
      {showStyleEditor && (
        <div
          className="panel"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}
        >
          {/* Templates & Apply/Reset */}
          <div className="col" style={{ gap: 6 }}>
            <label style={{ fontSize: 11, fontWeight: 700 }}>Plantillas guardadas</label>
            <div className="row" style={{ gap: 4 }}>
              <select
                className="select"
                style={{ flex: 1 }}
                value={activeStyle.id}
                onChange={(e) => {
                  const found =
                    e.target.value === DEFAULT_BIBLE_STYLE.id
                      ? DEFAULT_BIBLE_STYLE
                      : bibleStyles.find((s) => s.id === e.target.value);
                  if (found) updateStyleDraft({ ...DEFAULT_BIBLE_STYLE, ...found }, true);
                }}
              >
                <option value={DEFAULT_BIBLE_STYLE.id}>{DEFAULT_BIBLE_STYLE.name}</option>
                {bibleStyles
                  .filter((s) => s.id !== DEFAULT_BIBLE_STYLE.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
              {activeStyle.id !== DEFAULT_BIBLE_STYLE.id && (
                <button
                  className="btn btn-xs btn-danger"
                  onClick={() => void onDeleteBibleStyle(activeStyle.id)}
                >
                  ✕
                </button>
              )}
            </div>
            <input
              className="input"
              placeholder="Nombre de plantilla"
              value={activeStyle.name}
              onChange={(e) => setActiveStyle({ ...activeStyle, name: e.target.value })}
            />
            <div className="row" style={{ gap: 4 }}>
              <button
                className="btn btn-xs btn-primary"
                style={{ flex: 1 }}
                onClick={async () => {
                  const id = activeStyle.id === DEFAULT_BIBLE_STYLE.id ? `style-${Date.now()}` : activeStyle.id;
                  const toSave: BibleStyleConfig = {
                    ...activeStyle,
                    id,
                    name: activeStyle.name.trim() || 'Estilo personalizado',
                  };
                  hasLocalStyleEditRef.current = true;
                  await onSaveBibleStyle(toSave);
                  setActiveStyle(toSave);
                  onNotify(`Plantilla «${toSave.name}» guardada y fijada como tema activo.`);
                }}
              >
                Guardar plantilla
              </button>
              <button
                className="btn btn-xs"
                onClick={() => {
                  updateStyleDraft({ ...DEFAULT_BIBLE_STYLE }, true);
                  onNotify('Estilo restablecido a plantilla base.');
                }}
              >
                Restablecer
              </button>
            </div>
            <button
              className="btn btn-xs btn-live"
              onClick={() => void handleApplyStyleToProgram()}
              title="Aplica esta apariencia al MISMO pasaje ya emitido en Programa sin cambiar de cita (A-BIB-03)"
            >
              Aplicar apariencia a Programa
            </button>
          </div>

          {/* Typography */}
          <div className="col" style={{ gap: 6 }}>
            <label style={{ fontSize: 11, fontWeight: 700 }}>
              Tipografía ({activeStyle.fontSize} cqw · interlineado {activeStyle.lineHeight})
            </label>
            <select
              className="select"
              value={activeStyle.fontFamily}
              onChange={(e) => updateStyleDraft({ fontFamily: e.target.value })}
            >
              <option value="Segoe UI, system-ui, sans-serif">Segoe UI (Sans)</option>
              <option value="Georgia, Cambria, serif">Georgia (Serif)</option>
              <option value="Calibri, Arial, sans-serif">Calibri</option>
              <option value="Verdana, Geneva, sans-serif">Verdana</option>
            </select>
            <input
              type="range"
              className="range-slider"
              min={2.0}
              max={5.6}
              step={0.1}
              value={activeStyle.fontSize}
              onChange={(e) => updateStyleDraft({ fontSize: Number(e.target.value) })}
              title="Tamaño de texto"
            />
            <input
              type="range"
              className="range-slider"
              min={1.1}
              max={1.8}
              step={0.05}
              value={activeStyle.lineHeight}
              onChange={(e) => updateStyleDraft({ lineHeight: Number(e.target.value) })}
              title="Interlineado"
            />
            <div className="row" style={{ gap: 6 }}>
              <select
                className="select"
                style={{ flex: 1 }}
                value={activeStyle.fontWeight}
                onChange={(e) =>
                  updateStyleDraft({ fontWeight: e.target.value as BibleStyleConfig['fontWeight'] })
                }
              >
                <option value="normal">Normal</option>
                <option value="semibold">Seminegrita</option>
                <option value="bold">Negrita</option>
              </select>
              <input
                type="color"
                value={activeStyle.textColor}
                onChange={(e) => updateStyleDraft({ textColor: e.target.value })}
                title="Color del texto bíblico"
              />
              <input
                type="color"
                value={activeStyle.referenceColor ?? '#FFC400'}
                onChange={(e) => updateStyleDraft({ referenceColor: e.target.value })}
                title="Color de la referencia"
              />
            </div>
          </div>

          {/* Alignment, Shadow, Safe Area & Plate */}
          <div className="col" style={{ gap: 6 }}>
            <label style={{ fontSize: 11, fontWeight: 700 }}>
              Alineación, sombra y placa (opacidad {Math.round(activeStyle.plateOpacity * 100)}%)
            </label>
            <div className="row" style={{ gap: 4 }}>
              <select
                className="select"
                style={{ flex: 1 }}
                value={activeStyle.textAlign}
                onChange={(e) =>
                  updateStyleDraft({ textAlign: e.target.value as 'left' | 'center' | 'right' })
                }
              >
                <option value="left">Izquierda</option>
                <option value="center">Centro</option>
                <option value="right">Derecha</option>
              </select>
              <select
                className="select"
                style={{ flex: 1 }}
                value={activeStyle.verticalAlign}
                onChange={(e) =>
                  updateStyleDraft({
                    verticalAlign: e.target.value as 'flex-start' | 'center' | 'flex-end',
                  })
                }
              >
                <option value="flex-start">Arriba</option>
                <option value="center">Centro</option>
                <option value="flex-end">Abajo</option>
              </select>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <input
                type="color"
                value={activeStyle.plateColor}
                onChange={(e) => updateStyleDraft({ plateColor: e.target.value })}
                title="Color de placa detrás del texto"
              />
              <input
                type="range"
                className="range-slider"
                style={{ flex: 1 }}
                min={0}
                max={1}
                step={0.05}
                value={activeStyle.plateOpacity}
                onChange={(e) => updateStyleDraft({ plateOpacity: Number(e.target.value) })}
                title="Opacidad de placa (0% = sin placa, texto 100% visible)"
              />
            </div>
            <div className="row-wrap" style={{ gap: 8, fontSize: 11.5 }}>
              <label>
                <input
                  type="checkbox"
                  checked={Boolean(activeStyle.textShadow)}
                  onChange={(e) => updateStyleDraft({ textShadow: e.target.checked })}
                />{' '}
                Sombra
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={Boolean(activeStyle.textOutline)}
                  onChange={(e) => updateStyleDraft({ textOutline: e.target.checked })}
                />{' '}
                Contorno
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={activeStyle.showReference}
                  onChange={(e) => updateStyleDraft({ showReference: e.target.checked })}
                />{' '}
                Cita
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={activeStyle.showVersion}
                  onChange={(e) => updateStyleDraft({ showVersion: e.target.checked })}
                />{' '}
                Versión
              </label>
            </div>
          </div>

          {/* Background (Solid, Gradient, Direct Image Picker) */}
          <div className="col" style={{ gap: 6 }}>
            <label style={{ fontSize: 11, fontWeight: 700 }}>Fondo y área segura ({activeStyle.safeMarginPct}%)</label>
            <select
              className="select"
              value={activeStyle.backgroundType}
              onChange={(e) =>
                updateStyleDraft({
                  backgroundType: e.target.value as BibleStyleConfig['backgroundType'],
                })
              }
            >
              <option value="gradient">Degradado azul institucional</option>
              <option value="solid">Color sólido</option>
              <option value="image">Imagen local (PNG/JPG/WebP)</option>
            </select>
            {activeStyle.backgroundType === 'solid' && (
              <input
                type="color"
                value={activeStyle.backgroundColor}
                onChange={(e) => updateStyleDraft({ backgroundColor: e.target.value })}
              />
            )}
            {activeStyle.backgroundType === 'image' && (
              <div className="col" style={{ gap: 4 }}>
                <div className="row" style={{ gap: 4 }}>
                  <button
                    className="btn btn-xs btn-primary"
                    style={{ flex: 1 }}
                    onClick={() => void handlePickBackgroundImage()}
                  >
                    Elegir imagen...
                  </button>
                  <select
                    className="select"
                    value={activeStyle.backgroundImageFit ?? 'cover'}
                    onChange={(e) =>
                      updateStyleDraft({ backgroundImageFit: e.target.value as 'contain' | 'cover' })
                    }
                  >
                    <option value="cover">Cubrir</option>
                    <option value="contain">Contener</option>
                  </select>
                </div>
                <select
                  className="select"
                  value={activeStyle.backgroundAssetId ?? ''}
                  onChange={(e) =>
                    updateStyleDraft({ backgroundAssetId: e.target.value || undefined }, true)
                  }
                >
                  <option value="">— Elegir de Fondos —</option>
                  {backgroundAssets
                    .filter((a) => a.mediaType === 'image' && a.status === 'available')
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.displayName}
                      </option>
                    ))}
                </select>
              </div>
            )}
            <input
              type="range"
              className="range-slider"
              min={3}
              max={15}
              step={1}
              value={activeStyle.safeMarginPct}
              onChange={(e) => updateStyleDraft({ safeMarginPct: Number(e.target.value) })}
              title="Margen de área segura (%)"
            />
          </div>
        </div>
      )}

      {/* Main Bible Browser OR Manual Fallback */}
      {bibleVersions.length === 0 ? (
        <div className="panel col">
          <div className="notice-banner notice-warn">
            No hay versiones bíblicas locales importadas aún. Usa «Importar Biblias (.fsb/.json/.csv)» (puedes elegir varios archivos a la vez) o proyecta un pasaje autorizado manualmente:
          </div>
          <div className="row-wrap">
            <input
              className="input"
              style={{ flex: 1, minWidth: 180 }}
              placeholder="Cita (ej. Josué 1:9)"
              value={manualRef}
              onChange={(e) => setManualRef(e.target.value)}
            />
            <input
              className="input"
              style={{ width: 210 }}
              placeholder="Versión"
              value={manualVersion}
              onChange={(e) => setManualVersion(e.target.value)}
            />
          </div>
          <textarea
            className="textarea"
            placeholder="Pega aquí el texto bíblico autorizado..."
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
          />
          <div className="row">
            <button
              className="btn btn-sm"
              disabled={!manualRef.trim() || !manualText.trim()}
              onClick={() =>
                onPrepareScene(
                  buildSceneFromBible({
                    reference: manualRef.trim(),
                    versionName: manualVersion.trim() || 'Biblia',
                    text: manualText.trim(),
                    style: activeStyle,
                  })
                )
              }
            >
              Preparar en Previa
            </button>
            <button
              className="btn btn-sm btn-primary"
              disabled={!manualRef.trim() || !manualText.trim()}
              onClick={() => {
                onPublishScene(
                  buildSceneFromBible({
                    reference: manualRef.trim(),
                    versionName: manualVersion.trim() || 'Biblia',
                    text: manualText.trim(),
                    style: activeStyle,
                  })
                );
                setHasProjectedInSession(true);
              }}
            >
              ▶ Proyectar ahora
            </button>
          </div>
        </div>
      ) : layoutMode === 'grid' && !searchResults ? (
        /* VISTA CUADRICULADA — Libros (izq) + Capítulos y Versículos (der) lado a lado sin scroll vertical */
        <div className="bible-matrix-shell">
          <div className="between" style={{ gap: 6, flexWrap: 'wrap' }}>
            <div className="segmented">
              {(['all', 'AT', 'NT'] as const).map((t) => (
                <button
                  key={t}
                  className={`segmented-btn ${testament === t ? 'active' : ''}`}
                  style={{ padding: '2px 9px', fontSize: 11 }}
                  onClick={() => setTestament(t)}
                >
                  {t === 'all' ? 'Todos' : t}
                </button>
              ))}
            </div>
            <div className="row" style={{ gap: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
                {selectedBook} {selectedChapter}
                {verses[selectedVerseIdx]
                  ? `:${verses[selectedVerseIdx].verse}${
                      rangeEndIdx !== null && verses[rangeEndIdx] ? `-${verses[rangeEndIdx].verse}` : ''
                    }`
                  : ''}
              </span>
              {currentVersion && <span className="badge badge-gold">{currentVersion.abbreviation}</span>}
              <button
                className="btn btn-xs btn-primary"
                disabled={verses.length === 0}
                onClick={() => handleExplicitPublishVerse(selectedVerseIdx, rangeEndIdx)}
              >
                ▶ Proyectar selección
              </button>
            </div>
          </div>

          <div className="bible-matrix-workspace">
            {/* 1) Mitad izquierda: Matriz de los 66 libros por color */}
            <div className="bible-books-pane">
              <div className="bible-books-matrix">
                {filteredBooks.map((b) => {
                  const meta = getBookVisualMeta(b);
                  const isSelected = selectedBook === b;
                  return (
                    <button
                      key={b}
                      className={`bible-book-tile ${isSelected ? 'active' : ''}`}
                      style={{
                        backgroundColor: meta.bg,
                        color: meta.text,
                        borderBottomColor: meta.border,
                      }}
                      title={b}
                      onClick={() => {
                        setSelectedBook(b);
                        setSearchQuery('');
                        setSearchResults(null);
                      }}
                    >
                      {meta.abbr}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2) Mitad derecha: Capítulos (blanco) | Versículos (dorado) visibles a la vez */}
            <div className="bible-numbers-split">
              <div className="bible-numbers-pane">
                <div className="between" style={{ fontSize: 10.5, color: 'var(--text-muted)', padding: '0 2px' }}>
                  <span>Cap. {selectedBook} ({chapters.length})</span>
                </div>
                <div className="bible-numbers-grid">
                  {chapters.map((ch) => (
                    <button
                      key={ch}
                      className={`bible-num-cell is-chapter ${selectedChapter === ch ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedChapter(ch);
                        setSearchQuery('');
                        setSearchResults(null);
                      }}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bible-numbers-pane bible-verses-pane">
                <div className="between" style={{ fontSize: 10.5, color: 'var(--text-muted)', padding: '0 2px' }}>
                  <span>Vers. ({verses.length}) · Shift+clic rango</span>
                </div>
                <div className="bible-numbers-grid">
                  {verses.map((v, idx) => {
                    const inRange =
                      rangeEndIdx !== null
                        ? idx >= selectedVerseIdx && idx <= rangeEndIdx
                        : idx === selectedVerseIdx;
                    return (
                      <button
                        key={`${v.chapter}-${v.verse}-${idx}`}
                        className={`bible-num-cell is-verse ${inRange ? 'active' : ''}`}
                        title={`${v.book} ${v.chapter}:${v.verse} — ${v.text}`}
                        onClick={(e) => handleSelectVerseClick(idx, e.shiftKey)}
                      >
                        {v.verse}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 3) Franja compacta con el texto real del versículo seleccionado */}
          {verses[selectedVerseIdx] && (
            <div
              className="bible-selected-strip"
              draggable
              onDragStart={(e) => {
                const v = verses[selectedVerseIdx];
                if (!v) return;
                const ref =
                  rangeEndIdx !== null && verses[rangeEndIdx]
                    ? `${selectedBook} ${selectedChapter}:${v.verse}-${verses[rangeEndIdx].verse}`
                    : `${selectedBook} ${selectedChapter}:${v.verse}`;
                const txt =
                  rangeEndIdx !== null
                    ? verses
                        .slice(selectedVerseIdx, rangeEndIdx + 1)
                        .map((x) => `${x.verse} ${x.text}`)
                        .join(' ')
                    : v.text;
                startDragItem(
                  e,
                  {
                    kind: 'bible',
                    reference: ref,
                    text: txt,
                    versionName: currentVersion?.abbreviation || 'Biblia',
                    style: activeStyle,
                  },
                  ref
                );
              }}
              onDragEnd={endDragItem}
              title="Arrastra esta franja al Programa de culto para agregar la cita"
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong style={{ color: 'var(--accent-gold)', marginRight: 8 }}>
                  {selectedBook} {selectedChapter}:{verses[selectedVerseIdx].verse}
                  {rangeEndIdx !== null && verses[rangeEndIdx] ? `-${verses[rangeEndIdx].verse}` : ''}
                </strong>
                <span style={{ color: 'var(--text-primary)' }}>
                  {rangeEndIdx !== null
                    ? verses
                        .slice(selectedVerseIdx, rangeEndIdx + 1)
                        .map((v) => `${v.verse} ${v.text}`)
                        .join(' ')
                    : verses[selectedVerseIdx].text}
                </span>
              </div>
              <div className="row" style={{ gap: 5, flexShrink: 0 }}>
                {onAddBibleToProgram && (
                  <button
                    className="btn btn-xs"
                    onClick={() => {
                      const startV = verses[selectedVerseIdx];
                      if (!startV) return;
                      const endIdx =
                        rangeEndIdx !== null && rangeEndIdx >= selectedVerseIdx
                          ? Math.min(rangeEndIdx, verses.length - 1)
                          : selectedVerseIdx;
                      const chunk = verses.slice(selectedVerseIdx, endIdx + 1);
                      const lastV = chunk[chunk.length - 1] ?? startV;
                      const reference =
                        chunk.length > 1
                          ? `${startV.book} ${startV.chapter}:${startV.verse}-${lastV.verse}`
                          : `${startV.book} ${startV.chapter}:${startV.verse}`;
                      const text =
                        chunk.length > 1
                          ? chunk.map((v) => `${v.verse} ${v.text}`).join(' ')
                          : startV.text;
                      onAddBibleToProgram({
                        reference,
                        text,
                        versionName: currentVersion?.abbreviation || 'Biblia',
                        style: activeStyle,
                      });
                    }}
                  >
                    + Prog
                  </button>
                )}
                <button
                  className="btn btn-xs btn-primary"
                  onClick={() => handleExplicitPublishVerse(selectedVerseIdx, rangeEndIdx)}
                >
                  ▶ Proyectar
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* VISTA DE LISTA — 3 columnas responsivas (Libros | Capítulos | Versículos) */
        <div className="bible-list-split" style={{ minHeight: 340 }}>
          {/* Books column */}
          <div className="panel col" style={{ padding: 8, maxHeight: 480, overflowY: 'auto' }}>
            <div className="segmented" style={{ width: '100%' }}>
              {(['all', 'AT', 'NT'] as const).map((t) => (
                <button
                  key={t}
                  className={`segmented-btn ${testament === t ? 'active' : ''}`}
                  style={{ flex: 1, padding: '4px 4px', fontSize: 11 }}
                  onClick={() => setTestament(t)}
                >
                  {t === 'all' ? 'Todos' : t}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {filteredBooks.map((b) => (
                <button
                  key={b}
                  className={`nav-item ${selectedBook === b && !searchResults ? 'active' : ''}`}
                  style={{ padding: '4px 7px', fontSize: 11.5 }}
                  onClick={() => {
                    setSelectedBook(b);
                    setSearchQuery('');
                    setSearchResults(null);
                  }}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          {/* Chapters column */}
          <div className="panel col" style={{ padding: 8, maxHeight: 480, overflowY: 'auto' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
              Cap. ({chapters.length})
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
              {chapters.map((ch) => (
                <button
                  key={ch}
                  className={`btn btn-xs ${selectedChapter === ch && !searchResults ? 'btn-primary' : ''}`}
                  onClick={() => {
                    setSelectedChapter(ch);
                    setSearchQuery('');
                    setSearchResults(null);
                  }}
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>

          {/* Verses column */}
          <div className="panel col" style={{ padding: 8, maxHeight: 480, overflowY: 'auto' }}>
            <div className="between" style={{ marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
              <div className="row-wrap" style={{ gap: 6, alignItems: 'center' }}>
                <strong>
                  {searchResults
                    ? `Resultados (${searchResults.length})`
                    : `${selectedBook} ${selectedChapter}${
                        rangeEndIdx !== null && verses[selectedVerseIdx] && verses[rangeEndIdx]
                          ? `:${verses[selectedVerseIdx].verse}-${verses[rangeEndIdx].verse}`
                          : ''
                      }`}
                </strong>
                {searchResults !== null && (
                  <button
                    type="button"
                    className="btn btn-xs btn-active-toggle"
                    onClick={clearSearch}
                    title="Cerrar resultados y volver a libros y capítulos"
                  >
                    ← Volver a Biblia
                  </button>
                )}
              </div>
              <div className="row" style={{ gap: 6 }}>
                {currentVersion && <span className="badge">{currentVersion.abbreviation}</span>}
                {searchResults !== null &&
                  searchResults.length > 1 &&
                  searchResults.every(
                    (v) => v.book === searchResults[0].book && v.chapter === searchResults[0].chapter
                  ) && (
                    <button
                      type="button"
                      className="btn btn-xs btn-live"
                      onClick={() => handleExplicitPublishVerse(0, searchResults.length - 1)}
                      title="Proyectar todos los versículos de este rango juntos"
                    >
                      ▶ Proyectar rango ({searchResults[0].verse}–{searchResults[searchResults.length - 1].verse})
                    </button>
                  )}
                <button
                  className="btn btn-xs btn-primary"
                  disabled={activeVerseList.length === 0}
                  onClick={() => handleExplicitPublishVerse(selectedVerseIdx, rangeEndIdx)}
                >
                  ▶ Proyectar selección
                </button>
              </div>
            </div>

            {searchResults !== null && searchResults.length === 0 && (
              <div className="panel" style={{ textAlign: 'center', padding: 18 }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>
                  Sin coincidencias para «{searchQuery.trim()}»
                </div>
                <button type="button" className="btn btn-xs btn-primary" onClick={clearSearch}>
                  ← Volver a todos los libros
                </button>
              </div>
            )}

            {activeVerseList.map((v, idx) => {
              const inRange =
                rangeEndIdx !== null
                  ? idx >= selectedVerseIdx && idx <= rangeEndIdx
                  : idx === selectedVerseIdx;
              return (
                <div
                  key={`${v.book}-${v.chapter}-${v.verse}-${idx}`}
                  className={`queue-cue-row ${inRange ? 'is-selected' : ''}`}
                  style={{ alignItems: 'flex-start', padding: '7px 8px' }}
                  draggable
                  onDragStart={(e) =>
                    startDragItem(
                      e,
                      {
                        kind: 'bible',
                        reference: `${v.book} ${v.chapter}:${v.verse}`,
                        text: v.text,
                        versionName: currentVersion?.abbreviation || 'Biblia',
                        style: activeStyle,
                      },
                      `${v.book} ${v.chapter}:${v.verse}`
                    )
                  }
                  onDragEnd={endDragItem}
                  onClick={(e) => handleSelectVerseClick(idx, e.shiftKey)}
                >
                  <div style={{ flex: 1 }}>
                    <strong style={{ color: 'var(--accent-gold)', marginRight: 6 }}>
                      {searchResults ? `${v.book} ${v.chapter}:${v.verse}` : `${v.verse}`}
                    </strong>
                    <span>{v.text}</span>
                  </div>
                  <div className="row" style={{ gap: 4 }} onClick={(e) => e.stopPropagation()}>
                    {searchResults !== null && (
                      <button
                        className="btn btn-xs"
                        onClick={() => {
                          setSelectedBook(v.book);
                          setSelectedChapter(v.chapter);
                          setSearchQuery('');
                          setSearchResults(null);
                        }}
                        title={`Ir a ${v.book} ${v.chapter} en la Biblia`}
                      >
                        📖
                      </button>
                    )}
                    {onAddBibleToProgram && (
                      <button
                        className="btn btn-xs"
                        onClick={() =>
                          onAddBibleToProgram({
                            reference: `${v.book} ${v.chapter}:${v.verse}`,
                            text: v.text,
                            versionName: currentVersion?.abbreviation || 'Biblia',
                            style: activeStyle,
                          })
                        }
                        title="Agregar al Programa de culto"
                      >
                        + Prog
                      </button>
                    )}
                    <button
                      className="btn btn-xs btn-primary"
                      onClick={() => handleExplicitPublishVerse(idx, null)}
                      title="Proyectar este versículo"
                    >
                      ▶
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
