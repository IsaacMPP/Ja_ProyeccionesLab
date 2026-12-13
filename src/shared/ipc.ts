import type {
  Asset,
  BibleStyleConfig,
  BibleVerse,
  BibleVersion,
  Candidate,
  CaptureSourceInfo,
  FolderScanDiagnostic,
  HymnalCollectionId,
  HymnalMediaItem,
  LiveState,
  ManualTextSlideData,
  OperationProgress,
  OutputRole,
  Playlist,
  Program,
  RemoteControlStatus,
  ScenePayload,
  Settings,
  Slide,
  Song,
} from './types';

export interface ScanLibraryResult {
  rootPath: string;
  matchedCatalogCount: number;
  missingCatalogCount: number;
  additionalScannedCount: number;
  excludedOverlapCount: number;
  ignoredCount: number;
  assets: Asset[];
}

export interface ScanCollectionResult {
  collectionId: HymnalCollectionId;
  roots: string[];
  items: HymnalMediaItem[];
  diagnostics: FolderScanDiagnostic[];
}

export interface JaProyeccionesAPI {
  getAppInfo: () => Promise<{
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
  }>;
  /** Safely resolves physical OS file path for dragged-and-dropped File objects (Electron 32+ sandbox) */
  getPathForFile: (file: File) => string;

  // Portable Internal Folders & Custom App Icon
  openPortableFolder: (subfolder?: string) => Promise<void>;
  syncPortableFolders: () => Promise<{
    isPortable: boolean;
    dataRoot: string;
    importedBiblesCount: number;
    hymnalCount: number;
    cantosCount: number;
    multimediaAddedCount: number;
    backgroundsAddedCount: number;
    pdfsAddedCount: number;
    ceremonialMatchedCount: number;
    errors: string[];
  }>;
  pickCustomAppIcon: () => Promise<{ ok: boolean; iconUrl: string | null; filePath?: string }>;
  resetCustomAppIcon: () => Promise<{ ok: boolean; iconUrl: string | null }>;
  openSettingsWindow: () => Promise<void>;
  closeSettingsWindow: () => Promise<void>;

  // Settings
  getSettings: () => Promise<Settings>;
  updateSettings: (patch: Partial<Settings>) => Promise<Settings>;

  // Ceremonial & Multimedia Library
  listAssets: () => Promise<Asset[]>;
  selectFolder: (title?: string) => Promise<string | null>;
  scanCeremonialLibrary: (rootPath?: string) => Promise<ScanLibraryResult>;
  addMultimediaFolder: (folderPath?: string) => Promise<Asset[]>;
  removeMultimediaFolder: (folderPath: string) => Promise<Asset[]>;
  rescanMultimedia: () => Promise<Asset[]>;
  importMediaFiles: (opts: {
    mode: 'link' | 'copy';
    category?: Asset['category'];
    ministry?: Asset['ministry'];
    source?: Asset['source'];
    filePaths?: string[];
  }) => Promise<Asset[]>;
  updateAsset: (id: string, patch: Partial<Asset>) => Promise<Asset>;
  relinkAsset: (id: string) => Promise<Asset | null>;
  deleteAsset: (id: string) => Promise<void>;
  revealAssetInFolder: (id: string) => Promise<void>;
  readPdfBytes: (mediaUrl: string) => Promise<Uint8Array | null>;

  // Himnario & Cantos Juveniles (2 independent collections + direct file picker + diagnostics)
  listHymnalItems: (collectionId?: HymnalCollectionId) => Promise<HymnalMediaItem[]>;
  addHymnalFolder: (collectionId: HymnalCollectionId, folderPath?: string) => Promise<ScanCollectionResult>;
  removeHymnalFolder: (collectionId: HymnalCollectionId, folderPath: string) => Promise<ScanCollectionResult>;
  rescanHymnalCollection: (collectionId: HymnalCollectionId) => Promise<ScanCollectionResult>;
  pickDirectHymnalFiles: (collectionId: HymnalCollectionId) => Promise<HymnalMediaItem[]>;
  removeHymnalItem: (collectionId: HymnalCollectionId, itemId: string) => Promise<HymnalMediaItem[]>;
  getScanDiagnostics: () => Promise<FolderScanDiagnostic[]>;

  // Programs
  listPrograms: () => Promise<Program[]>;
  saveProgram: (program: Program) => Promise<Program>;
  deleteProgram: (id: string) => Promise<void>;
  duplicateProgram: (id: string) => Promise<Program>;
  exportProgramJson: (id: string) => Promise<string | null>;
  importProgramJson: () => Promise<Program | null>;

  // Playlists (separate from Ceremonial Programs!)
  listPlaylists: () => Promise<Playlist[]>;
  savePlaylist: (playlist: Playlist) => Promise<Playlist>;
  deletePlaylist: (id: string) => Promise<void>;
  playlistStep: (opts: { playlistId: string; direction: 'next' | 'prev' }) => Promise<LiveState>;
  playlistPlayEntry: (opts: { playlistId: string; entryId: string; publishNow?: boolean }) => Promise<LiveState>;
  playlistStop: () => Promise<LiveState>;

  // Candidates
  listCandidates: (eventId?: string) => Promise<Candidate[]>;
  saveCandidate: (candidate: Candidate) => Promise<Candidate>;
  bulkSaveCandidates: (candidates: Candidate[]) => Promise<Candidate[]>;
  deleteCandidate: (id: string) => Promise<void>;
  deleteCandidatesForEvent: (eventId: string) => Promise<void>;
  pickCsvFileText: () => Promise<string | null>;
  pickPhotoFolderMatches: (candidateIds: string[]) => Promise<
    { candidateId: string; candidateName: string; matchedFilePath: string; fileName: string }[]
  >;
  assignPhotoToCandidate: (candidateId: string, filePath: string, copyManaged: boolean) => Promise<Candidate>;

  // Slides & Bible Styles
  listSlides: () => Promise<Slide[]>;
  saveSlide: (slide: Slide) => Promise<Slide>;
  deleteSlide: (id: string) => Promise<void>;
  importPowerPointFile: (filePath?: string) => Promise<{
    canceled?: boolean;
    mode?: 'pdf-converted' | 'native-slides' | 'reused-pdf';
    engine?: 'powerpoint-com' | 'libreoffice' | 'native-openxml' | 'cache';
    pdfAsset?: Asset;
    slides?: Slide[];
    slideCount?: number;
    note?: string;
    error?: string;
  }>;
  listBibleStyles: () => Promise<BibleStyleConfig[]>;
  saveBibleStyle: (style: BibleStyleConfig) => Promise<BibleStyleConfig>;
  deleteBibleStyle: (id: string) => Promise<void>;
  listCustomTemplates: () => Promise<ManualTextSlideData[]>;
  saveCustomTemplate: (tpl: ManualTextSlideData) => Promise<ManualTextSlideData>;
  deleteCustomTemplate: (id: string) => Promise<void>;

  // Manual Songs
  listSongs: () => Promise<Song[]>;
  saveSong: (song: Song) => Promise<Song>;
  deleteSong: (id: string) => Promise<void>;

  // Bible (offline local authorized versions)
  listBibleVersions: () => Promise<BibleVersion[]>;
  importBibleVersionFile: () => Promise<BibleVersion | null>;
  deleteBibleVersion: (id: string) => Promise<void>;
  searchBibleVerses: (opts: { versionId: string; query: string; limit?: number }) => Promise<BibleVerse[]>;
  getBibleBooks: (versionId: string) => Promise<string[]>;
  getBibleChapters: (versionId: string, book: string) => Promise<number[]>;
  getBibleChapter: (versionId: string, book: string, chapter: number) => Promise<BibleVerse[]>;

  // Multi-Output Router & Live State
  getLiveState: () => Promise<LiveState>;
  setSelection: (patch: {
    activeProgramId?: string | null;
    selectedBlockId?: string | null;
    selectedCueId?: string | null;
  }) => Promise<LiveState>;
  setPreviewScene: (scene: ScenePayload | null) => Promise<LiveState>;
  inspectOutput: (outputId: string) => Promise<LiveState>;
  setSelectedTargetOutputs: (targetIds: string[]) => Promise<LiveState>;
  publishToOutputs: (opts?: {
    scene?: ScenePayload;
    targetOutputIds?: string[];
    transitionMs?: number;
    blockId?: string | null;
    cueId?: string | null;
  }) => Promise<LiveState>;
  transferOutputContent: (sourceOutputId: string, targetOutputId: string) => Promise<LiveState>;
  openOutputWindow: (outputId: string) => Promise<LiveState>;
  closeOutputWindow: (outputId: string) => Promise<LiveState>;
  openAllProjectionOutputs: () => Promise<LiveState>;
  closeAllProjectionOutputs: () => Promise<LiveState>;
  identifyDisplays: () => Promise<LiveState>;
  setOutputAction: (
    outputId: string,
    action:
      | { type: 'toggle-black'; force?: boolean }
      | { type: 'toggle-freeze'; force?: boolean; frozenSnapshotUrl?: string | null }
      | { type: 'toggle-logo'; force?: boolean; logoAssetId?: string | null }
      | { type: 'clear-text' }
      | { type: 'clear-program' }
      | { type: 'set-role'; role: OutputRole }
      | { type: 'set-mute'; muted: boolean }
      | { type: 'set-volume'; volume: number }
      | { type: 'set-loop'; loop: boolean }
  ) => Promise<LiveState>;
  stepLivePresentation: (opts: {
    outputId?: string;
    direction: 'next' | 'prev' | 'first' | 'last';
  }) => Promise<LiveState>;
  controlOutputSession: (
    outputId: string,
    cmd: { action: 'play' | 'pause' | 'stop' | 'restart' | 'seek'; value?: number }
  ) => Promise<LiveState>;
  reportOutputProgress: (
    outputId: string,
    data: { sessionId: string; currentTime: number; duration: number; playing: boolean; ended?: boolean }
  ) => void;
  toggleRehearsalMode: (force?: boolean) => Promise<LiveState>;
  toggleOutputsLock: (force?: boolean) => Promise<LiveState>;
  applyBibleStyleToOutput: (opts: {
    outputId: string;
    reference: string;
    style: BibleStyleConfig;
  }) => Promise<LiveState>;
  setTransitionMs: (ms: number) => Promise<LiveState>;

  // Window/Screen Capture (CAP-01, CAP-02)
  listCaptureSources: () => Promise<CaptureSourceInfo[]>;
  pickBackgroundImageFile: () => Promise<Asset | null>;

  // Global Single Solo Audio Channel
  controlSoloAudio: (cmd: {
    action:
      | 'load'
      | 'play'
      | 'pause'
      | 'stop'
      | 'restart'
      | 'seek'
      | 'volume'
      | 'mute'
      | 'loop'
      | 'duck-policy';
    assetId?: string | null;
    mediaUrl?: string | null;
    title?: string | null;
    value?: number;
    muted?: boolean;
    loop?: boolean;
    duckPolicy?: 'duck' | 'pause' | 'mix';
  }) => Promise<LiveState>;
  reportSoloAudioProgress: (data: { currentTime: number; duration: number; playing: boolean }) => void;
  stopAllAudio: () => Promise<LiveState>;

  onLiveStateChanged: (cb: (state: LiveState) => void) => () => void;
  onOperationProgress: (cb: (progress: OperationProgress) => void) => () => void;
  onDataChanged: (cb: (reason: string) => void) => () => void;

  // Local Wi-Fi Web Remote Control (iPad / Tablet / Mobile)
  getRemoteControlStatus: () => Promise<RemoteControlStatus>;
  updateRemoteControlConfig: (patch: {
    enabled?: boolean;
    port?: number;
    pinEnabled?: boolean;
    pin?: string;
    regeneratePin?: boolean;
  }) => Promise<RemoteControlStatus>;
  openRemoteControlInBrowser: () => Promise<boolean>;
  onRemoteControlStatusChanged: (cb: (status: RemoteControlStatus) => void) => () => void;

  // Backups
  exportBackup: () => Promise<{ filePath: string; sizeBytes: number; exportedAt: string } | null>;
  restoreBackup: () => Promise<{ ok: boolean; message: string }>;
}

declare global {
  interface Window {
    jaProyecciones: JaProyeccionesAPI;
  }
}
