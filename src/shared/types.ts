// =============================================================================
// JA PROYECCIONES LAB — Shared Domain Types & Contracts (Rev. 1.0)
// =============================================================================

export type BuiltInMinistryId =
  | 'mexico'
  | 'biblia'
  | 'ja'
  | 'lj'
  | 'gm'
  | 'conquistadores'
  | 'aventureros'
  | 'general'
  | 'mm'
  | 'mia'
  | 'escuela-sabatica'
  | 'mayordomia'
  | 'ministerio-personal'
  | 'familia'
  | 'musica';

/** Extensible church ministry or custom section ID (built-in or user-created) */
export type MinistryId = BuiltInMinistryId | (string & {});

export interface MinistrySection {
  id: MinistryId;
  name: string;
  shortName?: string;
  icon: string;
  color: string;
  isBuiltIn?: boolean;
  pinnedToSidebar?: boolean;
  hidden?: boolean;
  order: number;
}

export type ClubId = 'lj' | 'gm' | 'conquistadores' | 'aventureros';

export type VenueType = 'inside' | 'outside';

export type CeremonyTypeId =
  | 'apertura'
  | 'panoletas'
  | 'dia-aventurero-es'
  | 'dia-aventurero-cd'
  | 'dia-conquistador-op1'
  | 'dia-conquistador-op2'
  | 'investidura'
  | 'honores'
  | 'blank';

export type AssetMediaType = 'image' | 'video' | 'audio' | 'pdf' | 'other';

export type AssetStatus = 'available' | 'missing' | 'unverified' | 'error';

export type AssetCategory =
  | 'honores-mexico'
  | 'honores-biblia'
  | 'aventureros'
  | 'conquistadores'
  | 'guias-mayores'
  | 'ja-lj'
  | 'musica-ceremonial'
  | 'himnos'
  | 'fondos'
  | 'temas'
  | 'aspirantes'
  | 'logos-clases'
  | 'videos'
  | 'documentos';

export interface Asset {
  id: string;
  category: AssetCategory;
  ministry: MinistryId;
  displayName: string;
  relativePath?: string;
  managedPath?: string;
  externalPath?: string;
  rootPath?: string;
  mimeType: string;
  mediaType: AssetMediaType;
  tags: string[];
  durationMs?: number;
  width?: number;
  height?: number;
  fileSize?: number;
  mtimeMs?: number;
  /** SHA-256 hex digest of the file contents to prevent duplicate imports/backgrounds */
  contentHash?: string;
  status: AssetStatus;
  codecWarning?: string;
  errorMessage?: string;
  source: 'catalog-22' | 'catalog-pending' | 'scanned' | 'imported' | 'candidate-photo' | 'background';
  freeResourceOnly?: boolean;
  verificationNote?: string;
  favorite?: boolean;
  lastUsedAt?: string;
  updatedAt: string;
}

export type HymnalCollectionId = 'himnario' | 'cantos-juveniles';

export interface HymnalMediaItem {
  id: string;
  collectionId: HymnalCollectionId;
  rootPath: string;
  relativePath: string;
  fileName: string;
  extension: string;
  number: number | null;
  numberLabel: string | null;
  title: string;
  mediaType: 'video' | 'audio';
  mimeType: string;
  fileSize: number;
  mtimeMs?: number;
  playbackCompatible: boolean;
  compatibilityNote?: string;
  /** True when the file was added directly via the file picker rather than a linked folder */
  isDirectFile?: boolean;
}

export interface FolderScanDiagnostic {
  collectionId: string;
  chosenPath: string;
  resolvedPath: string;
  scannedAt: string;
  entriesCount: number;
  subfoldersCount: number;
  extensions: Record<string, number>;
  compatibleCount: number;
  incompatibleCount: number;
  errors: string[];
  sampleNames: string[];
}

export type CueType =
  | 'asset'
  | 'text'
  | 'slide'
  | 'candidate'
  | 'certification'
  | 'audio'
  | 'pdf-page'
  | 'bible'
  | 'song'
  | 'youtube'
  | 'black'
  | 'hold'
  | 'note';

export type AdvancePolicy = 'manual' | 'on-media-end';

export type AudioActionType = 'none' | 'play-bgm' | 'pause-bgm' | 'stop-bgm' | 'stop-all';

export interface ManualTextSlideData {
  id?: string;
  title: string;
  subtitle?: string;
  body: string;
  footer?: string;
  ministry?: MinistryId;
  /** Optional custom accent bar color (inherited from MinistrySection) */
  accentColor?: string;
  /** Distinguishes reusable visual templates ('template') from club ideals ('ideal') */
  kind?: 'ideal' | 'template';
  /** Club ideal sub-classification (Voto, Ley, Lema, Blanco, Himno, Ceremonia) */
  idealType?: 'voto' | 'ley' | 'lema' | 'blanco' | 'himno' | 'ceremonia' | 'otro';
  /** If true, this text template is also pinned inside its Club visual board */
  pinnedToClub?: boolean;
  /** Soft-hide flag for built-in starter / UMSE templates */
  hidden?: boolean;
  sourcePages: number[];
  isManualTextFallback?: boolean;
  /** Rich visual appearance (background image, font, plate, alignment — same engine as Bible) */
  style?: BibleStyleConfig;
}

export interface OperationProgress {
  active: boolean;
  title: string;
  detail: string;
  current: number;
  total: number;
  percent: number | null;
}

export interface Cue {
  id: string;
  order: number;
  title: string;
  type: CueType;
  assetId?: string;
  candidateId?: string;
  slideId?: string;
  songId?: string;
  songVerseIndex?: number;
  hymnalItemId?: string;
  hymnalCollectionId?: HymnalCollectionId;
  hymnalRelativePath?: string;
  hymnalMediaType?: 'video' | 'audio';
  youtubeId?: string;
  pdfAssetId?: string;
  pdfPage?: number;
  bibleReference?: string;
  bibleText?: string;
  bibleVersionName?: string;
  bibleStyle?: BibleStyleConfig;
  manualText?: ManualTextSlideData;
  aspectFit?: 'contain' | 'cover';
  transitionMs?: number;
  audioAction?: AudioActionType;
  bgmAssetId?: string;
  notes?: string;
  sourcePages?: number[];
  advancePolicy: AdvancePolicy;
  enabled: boolean;
  clubTag?: ClubId | 'ja' | 'mexico' | 'biblia';
  skipReason?: string;
  /** Operational operator state (HON-03, CER-03, PRG-02) — never implies public emission */
  operationalStatus?: 'pending' | 'done' | 'skipped';
}

export interface ProgramBlock {
  id: string;
  order: number;
  title: string;
  plannedMinutes: number | null;
  notes: string;
  responsible?: string;
  sourcePages?: number[];
  subcues: Cue[];
  enabled: boolean;
  modifiedFromTemplate?: boolean;
  normativeNote?: string;
  candidateBlockRole?:
    | 'investidura'
    | 'panoletas'
    | 'certificacion'
    | 'barra-conducta'
    | 'estrellas-servicio'
    | 'clases-agrupadas';
}

export interface NormativeDiscrepancy {
  id: string;
  title: string;
  description: string;
  sourcePages: number[];
  options: { value: string; label: string; detail: string }[];
  defaultValue: string;
}

export interface CeremonyTemplate {
  id: CeremonyTypeId;
  title: string;
  shortTitle: string;
  sourceEdition: 'UMSE-2026';
  sourcePages: number[];
  printedTotalMinutes: number | null;
  computedTotalMinutes: number | null;
  version: string;
  description: string;
  materialsChecklist: string[];
  warnings: string[];
  discrepancies: NormativeDiscrepancy[];
  immutableBlocks: Omit<ProgramBlock, 'modifiedFromTemplate'>[];
}

export interface ConfirmedVariants {
  mexicoEntranceMarch?: 'dios-guarde-instrumental' | 'toque-bandera';
  mexicoExitMarch?: 'dios-guarde-instrumental' | 'toque-bandera';
  clasesAgrupadasLocation?: 'end-of-investidura' | 'recognitions';
  ljLegionPlacement?: 'after-ja-ideals' | 'after-biblia' | 'before-ja-ideals';
  coordinateGmLjLegion?: 'separate-both' | 'coordinated-once';
  mjFlagsEntryMode?: 'joint' | 'individual';
  conquistadoresVideoMinutes?: 1 | 2 | 3;
  includePanoletasExplanationSubblock?: boolean;
  hasAssociationAuthorization?: boolean;
  associationAuthorizationNote?: string;
}

export interface Program {
  id: string;
  title: string;
  date: string;
  church: string;
  district: string;
  association?: string;
  theme?: string;
  venue: VenueType;
  enabledClubs: ClubId[];
  templateId: CeremonyTypeId;
  templateVersion: string;
  printedTotalMinutes: number | null;
  blocks: ProgramBlock[];
  confirmedVariants: ConfirmedVariants;
  createdAt: string;
  updatedAt: string;
}

export type CandidateCategory =
  | 'clase'
  | 'panoleta'
  | 'clases-agrupadas'
  | 'barra-buena-conducta'
  | 'estrella-servicio';

export interface Candidate {
  id: string;
  eventId: string;
  fullName: string;
  photoAssetId?: string;
  ministry: ClubId;
  classId?: string;
  advanced?: boolean;
  church?: string;
  clubName?: string;
  district?: string;
  displayOrder: number;
  category: CandidateCategory;
  recognition?: string;
  privateNotes?: string;
  readyStatus: 'pending' | 'ready' | 'presented';
  photoPermissionConfirmed?: boolean;
  /** Non-destructive photo framing inside candidate card (ASP-01) */
  photoCrop?: { x: number; y: number; zoom: number };
  updatedAt: string;
}

export type SlideElementType = 'text' | 'image' | 'shape';

export interface SlideElement {
  id: string;
  type: SlideElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  fontSize?: number;
  fontWeight?: 'normal' | 'medium' | 'semibold' | 'bold';
  fontStyle?: 'normal' | 'italic';
  color?: string;
  textAlign?: 'left' | 'center' | 'right';
  lineHeight?: number;
  assetId?: string;
  objectFit?: 'contain' | 'cover';
  backgroundColor?: string;
  borderRadius?: number;
  opacity?: number;
  zIndex: number;
}

export type SlideTemplateCategory =
  | 'titulo'
  | 'canto'
  | 'versiculo'
  | 'ideal'
  | 'oracion'
  | 'tema'
  | 'aspirante'
  | 'cierre'
  | 'bienvenida';

export interface Slide {
  id: string;
  title: string;
  templateCategory: SlideTemplateCategory;
  ministry?: MinistryId;
  aspectRatio: '16:9';
  backgroundColor: string;
  backgroundAssetId?: string;
  backgroundMediaType?: 'image' | 'video';
  backgroundOverlayOpacity?: number;
  elements: SlideElement[];
  isTemplate?: boolean;
  updatedAt: string;
}

export interface SongSection {
  id: string;
  label: string;
  isChorus?: boolean;
  lines: string;
}

export interface Song {
  id: string;
  number?: number;
  title: string;
  category: 'himnario' | 'juvenil' | 'club' | 'especial' | 'tema';
  ministry?: MinistryId;
  year?: number;
  tags: string[];
  sections: SongSection[];
  assetIds: string[];
  sourceLicense?: string;
  updatedAt: string;
}

export interface BibleVerse {
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface BibleVersion {
  id: string;
  name: string;
  abbreviation: string;
  copyrightNotice: string;
  source: string;
  verseCount: number;
  importedAt: string;
}

export interface BibleStyleConfig {
  id: string;
  name: string;
  fontFamily: string;
  fontSize: number; // cqw units
  fontWeight: 'normal' | 'semibold' | 'bold';
  textColor: string;
  lineHeight: number;
  textAlign: 'left' | 'center' | 'right';
  verticalAlign: 'flex-start' | 'center' | 'flex-end';
  safeMarginPct: number;
  plateColor: string;
  plateOpacity: number;
  backgroundType: 'solid' | 'gradient' | 'image';
  backgroundColor: string;
  backgroundGradient: string;
  backgroundAssetId?: string;
  backgroundMediaType?: 'image' | 'video';
  backgroundOpacity: number;
  showReference: boolean;
  showVersion: boolean;
  versesPerSlide: 1 | 2 | 3;
  textShadow?: boolean;
  textOutline?: boolean;
  backgroundImageFit?: 'contain' | 'cover';
  referenceColor?: string;
  referenceSize?: number;
}

// =============================================================================
// LISTAS DE REPRODUCCIÓN (Sección 9 — separadas de ProgramPlan ceremonial)
// =============================================================================

export type PlaylistMode = 'normal' | 'shuffle' | 'repeat-list' | 'repeat-one';

export interface PlaylistEntry {
  id: string;
  title: string;
  kind: 'audio' | 'video' | 'hymn' | 'canto' | 'youtube';
  assetId?: string;
  hymnalItemId?: string;
  hymnalCollectionId?: HymnalCollectionId;
  hymnalRelativePath?: string;
  youtubeId?: string;
  mediaUrl?: string;
  audioOnly?: boolean;
  loopVideo?: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  mode: PlaylistMode;
  autoNext: boolean;
  /** Always false by default for every new playlist (Section 9, T18) */
  autoPublish: boolean;
  targetOutputIds: string[];
  entries: PlaylistEntry[];
  updatedAt: string;
}

// =============================================================================
// MULTIPANTALLA Y MOTOR DE SALIDAS INDEPENDIENTES (Sección 4)
// =============================================================================

export type OutputRole = 'operator' | 'principal' | 'auxiliary';

export interface DisplayInfo {
  id: number;
  label: string;
  width: number;
  height: number;
  x: number;
  y: number;
  scaleFactor: number;
  isPrimary: boolean;
}

export interface OutputState {
  id: string;
  displayId: number | null;
  label: string;
  width: number;
  height: number;
  scaleFactor: number;
  isPrimaryOsDisplay: boolean;
  /** True ONLY for internal console rehearsal output (CORE-04: never counts as physical projector) */
  isLocalProgram?: boolean;
  role: OutputRole;
  connected: boolean;
  visible: boolean;
  identifyOverlay: boolean;
  windowMode: 'fullscreen' | 'rehearsal-window';
  scene: ScenePayload | null;
  isBlack: boolean;
  isFrozen: boolean;
  /** Exact captured frame (JPEG data URL) frozen on the public output while operator prepares/plays behind */
  frozenSnapshotUrl?: string | null;
  /** Fallback frozen scene metadata when no live window capture was available (e.g. local rehearsal) */
  frozenScene?: ScenePayload | null;
  frozenTextCleared?: boolean;
  frozenShowLogoOverlay?: boolean;
  frozenIsBlack?: boolean;
  showLogoOverlay: boolean;
  logoAssetId: string | null;
  logoMediaType?: 'image' | 'video' | null;
  idleBackgroundAssetId?: string | null;
  idleBackgroundMediaType?: 'image' | 'video' | null;
  textCleared: boolean;
  transitionMs: number;
  muted: boolean;
  volume: number;
  loop: boolean;
  sessionId: string | null;
  lastError: string | null;
}

export interface PlaybackSession {
  id: string;
  mediaUrl: string;
  title: string;
  playing: boolean;
  currentTime: number;
  duration: number;
  targetOutputIds: string[];
  commandSeq: number;
  lastCommand?: 'play' | 'pause' | 'stop' | 'seek' | 'restart';
  seekTarget?: number;
}

export type BgmDuckPolicy = 'duck' | 'pause' | 'mix';
export type HymnEndBehavior = 'idle-background' | 'hold-last-frame' | 'black' | 'prepare-next';

export interface ShortcutConfig {
  projectPrepared: string;
  toggleBlack: string;
  nextProgramCue: string;
  prevProgramCue: string;
  stopAllAudio: string;
  focusSearch: string;
}

export interface Settings {
  libraryRoot: string | null;
  multimediaRoots: string[];
  hymnalRoots: string[];
  cantosRoots: string[];
  backgroundsRoots: string[];
  managedMediaRoot: string;
  preferredPrincipalDisplayId: number | null;
  transitionMs: number;
  defaultAspectFit: 'contain' | 'cover';
  /** Default FALSE per Section 2.1 ("Por defecto no emitir por doble clic") */
  doubleClickToProject: boolean;
  audioOutputDeviceId: string;
  masterVolume: number;
  sceneVolume: number;
  soloAudioVolume: number;
  bgmDuckPolicy: BgmDuckPolicy;
  bgmFadeMs: number;
  hymnEndBehavior: HymnEndBehavior;
  defaultLogoAssetId: string | null;
  /** Default background image shown when a video ends or Program has no active scene (never overrides Black shutter) */
  defaultIdleBackgroundAssetId?: string | null;
  shortcuts: ShortcutConfig;
  theme: 'dark' | 'high-contrast';
  lastOpenedProgramId: string | null;
  manualPdfPath: string | null;
  /** Optional custom system/window icon (.png / .ico / .jpg / .webp) */
  customAppIconPath?: string | null;
  /** Hidden catalog asset IDs removed by the user from Clubes e Ideales (never deletes files on disk) */
  hiddenClubAssetIds?: string[];
  /** Custom visual ordering of asset/card IDs per club in Clubes e Ideales */
  clubAssetOrder?: Record<string, string[]>;
  /** Persisted YouTube video library shown as a visual grid in YouTubeView */
  savedYouTubeVideos?: SavedYouTubeVideo[];
  /** Local Wi-Fi Web Remote Control (iPad / Tablet / Mobile) */
  remoteControlEnabled?: boolean;
  remoteControlPort?: number;
  remoteControlPinEnabled?: boolean;
  remoteControlPin?: string;
  /** Persisted active Bible theme ID & snapshot so BG/typography survive restarts and apply on Mobile Remote */
  activeBibleStyleId?: string | null;
  activeBibleStyle?: BibleStyleConfig | null;
  /** Editable catalog of church ministries & custom sections (MM, MIA, ES, JA, custom, sidebar pins) */
  customMinistries?: MinistrySection[];
}

export type RemoteControlMode = 'operator' | 'preacher';

export interface RemoteControlClientInfo {
  id: string;
  mode: RemoteControlMode;
  deviceLabel: string;
  connectedAt: string;
}

export interface RemoteControlStatus {
  running: boolean;
  port: number;
  pinEnabled: boolean;
  pin: string;
  urls: string[];
  primaryUrl: string | null;
  qrSvg: string | null;
  connectedClients: number;
  clients: RemoteControlClientInfo[];
  lastError: string | null;
}

export interface SavedYouTubeVideo {
  videoId: string;
  title: string;
  embedUrl: string;
  originalUrl: string;
  thumbnailUrl: string;
  addedAt: string;
}

export interface ScenePayload {
  id: string;
  label: string;
  type:
    | 'empty'
    | 'black'
    | 'asset-image'
    | 'asset-video'
    | 'asset-audio'
    | 'slide'
    | 'manual-text'
    | 'candidate'
    | 'certification'
    | 'bible'
    | 'song-section'
    | 'pdf-page'
    | 'youtube'
    | 'capture';
  assetId?: string;
  mediaUrl?: string;
  mimeType?: string;
  aspectFit: 'contain' | 'cover';
  slide?: Slide;
  manualText?: ManualTextSlideData;
  candidate?: {
    id: string;
    fullName: string;
    ministry: ClubId;
    ministryLabel: string;
    className?: string;
    advanced?: boolean;
    church?: string;
    clubName?: string;
    recognition?: string;
    category: CandidateCategory;
    photoUrl?: string;
    logoUrl?: string;
    eventTheme?: string;
    eventTitle?: string;
  };
  certification?: {
    eventTitle: string;
    church: string;
    association?: string;
    year: string;
    countsByMinistry: {
      ministry: ClubId;
      label: string;
      total: number;
      byClass: { className: string; count: number }[];
    }[];
    grandTotal: number;
    disclaimer: string;
  };
  bible?: {
    reference: string;
    versionName: string;
    text: string;
    slideIndex: number;
    totalSlides: number;
    style?: BibleStyleConfig;
  };
  songSection?: {
    songTitle: string;
    songNumber?: number;
    sectionLabel: string;
    lines: string;
  };
  pdfPage?: {
    pdfUrl: string;
    pageNumber: number;
    totalPages?: number;
    title: string;
  };
  youtube?: {
    videoId: string;
    title: string;
    embedUrl: string;
    originalUrl: string;
  };
  capture?: {
    sourceId: string;
    sourceName: string;
    kind: 'window' | 'screen';
    thumbnailDataUrl?: string;
  };
  sourceCueId?: string;
  sourceBlockId?: string;
  missingWarning?: string;
}

export interface ChannelPlaybackState {
  assetId: string | null;
  mediaUrl: string | null;
  title: string | null;
  playing: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  loop: boolean;
  commandSeq: number;
  lastCommand?: 'play' | 'pause' | 'stop' | 'seek' | 'restart';
  seekTarget?: number;
}

export interface PlaylistRuntimeState {
  activePlaylistId: string | null;
  activeEntryId: string | null;
  playing: boolean;
  /** Token incremented on every explicit change/stop to prevent stale EOF race conditions (T19) */
  runToken: number;
  playedIdsInShuffleRound: string[];
  lastStatusMessage: string | null;
}

export interface LiveState {
  activeProgramId: string | null;
  selectedBlockId: string | null;
  selectedCueId: string | null;
  liveBlockId: string | null;
  liveCueId: string | null;
  /** Independent private preview draft — never alters outputs */
  previewScene: ScenePayload | null;
  /** Output currently inspected in the Program supervisor monitor */
  inspectedOutputId: string;
  /** Explicit destinations selected for Proyectar / Enviar a varias */
  selectedTargetOutputIds: string[];
  /** Authoritative map of all real outputs (1:1 per display + optional local rehearsal) */
  outputs: OutputState[];
  /** Shared/independent media playback sessions */
  sessions: Record<string, PlaybackSession>;
  /** Single global Solo Audio / Música de fondo channel */
  soloAudioChannel: ChannelPlaybackState;
  bgmDuckPolicy: BgmDuckPolicy;
  bgmDuckingActive: boolean;
  masterVolume: number;
  transitionMs: number;
  rehearsalMode: boolean;
  /** CORE-03: Locks physical outputs against emissions/effects while keeping Preview editable */
  outputsLocked: boolean;
  playlistRuntime: PlaylistRuntimeState;
  displayWarning: string | null;
  lastError: string | null;
  stateVersion: number;
}

export interface PreflightReport {
  programId: string;
  totalBlocks: number;
  enabledBlocks: number;
  totalCues: number;
  missingAssets: {
    blockId: string;
    blockTitle: string;
    cueId: string;
    cueTitle: string;
    assetId: string;
    displayName: string;
    relativePath?: string;
  }[];
  unconfirmedDiscrepancies: {
    id: string;
    title: string;
    sourcePages: number[];
  }[];
  computedMinutes: number | null;
  printedMinutes: number | null;
  durationDiscrepancyNote?: string;
  readyToGoLive: boolean;
}

export interface CaptureSourceInfo {
  id: string;
  name: string;
  kind: 'window' | 'screen';
  thumbnailDataUrl: string;
  isSelfWindow: boolean;
}

export type ModuleId =
  | 'biblia'
  | 'himnario'
  | 'multimedia'
  | 'plantillas'
  | 'youtube'
  | 'presentaciones'
  | 'captura'
  | 'fondos'
  | 'listas'
  | 'ideales'
  | 'honores'
  | 'ceremonias'
  | 'aspirantes'
  | 'programas'
  | 'manual'
  | 'inicio'
  | 'configuracion';
