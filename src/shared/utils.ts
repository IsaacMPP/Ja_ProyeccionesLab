import type { BibleStyleConfig, Settings, ShortcutConfig } from './types';

export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeRelativePath(relPath: string): string {
  return relPath.replace(/\\/g, '/').replace(/^\/+/, '');
}

/**
 * Component-normalized path comparison for root overlap exclusion (T13).
 * Returns true if `candidatePath` is inside or equal to `rootPath`.
 */
export function isPathInsideOrEqual(candidatePath: string, rootPath: string): boolean {
  if (!candidatePath || !rootPath) return false;
  const norm = (p: string) =>
    p
      .replace(/\\/g, '/')
      .replace(/\/+$/, '')
      .toLowerCase();
  const c = norm(candidatePath);
  const r = norm(rootPath);
  return c === r || c.startsWith(`${r}/`);
}

const IGNORED_BASENAMES = new Set([
  '.ds_store',
  'thumbs.db',
  'desktop.ini',
  'inventario.txt',
  'inventario-referencia.txt',
]);

export function shouldIgnoreScannedFile(filename: string): boolean {
  const lower = filename.toLowerCase();
  if (IGNORED_BASENAMES.has(lower)) return true;
  if (lower.startsWith('._')) return true;
  if (lower.startsWith('~$')) return true;
  return false;
}

export function detectMediaTypeFromExtension(extWithDot: string): {
  mediaType: 'image' | 'video' | 'audio' | 'pdf' | 'other';
  mimeType: string;
  playbackCompatible: boolean;
  compatibilityNote?: string;
} {
  const ext = extWithDot.toLowerCase();
  switch (ext) {
    case '.png':
      return { mediaType: 'image', mimeType: 'image/png', playbackCompatible: true };
    case '.jpg':
    case '.jpeg':
      return { mediaType: 'image', mimeType: 'image/jpeg', playbackCompatible: true };
    case '.webp':
      return { mediaType: 'image', mimeType: 'image/webp', playbackCompatible: true };
    case '.gif':
      return { mediaType: 'image', mimeType: 'image/gif', playbackCompatible: true };
    case '.bmp':
      return { mediaType: 'image', mimeType: 'image/bmp', playbackCompatible: true };
    case '.mp4':
    case '.m4v':
      return { mediaType: 'video', mimeType: 'video/mp4', playbackCompatible: true };
    case '.webm':
      return { mediaType: 'video', mimeType: 'video/webm', playbackCompatible: true };
    case '.mov':
      return {
        mediaType: 'video',
        mimeType: 'video/quicktime',
        playbackCompatible: true,
        compatibilityNote: 'Contenedor MOV: depende del códec interno (H.264/AAC recomendado).',
      };
    case '.avi':
      return { mediaType: 'video', mimeType: 'video/x-msvideo', playbackCompatible: true,
        compatibilityNote: 'AVI: conversión automática a MP4 mediante FFmpeg (requiere FFmpeg instalado o incluido).', };
    case '.mkv':
    case '.wmv':
    case '.mpeg':
    case '.mpg':
      return {
        mediaType: 'video',
        mimeType: 'video/mp4',
        playbackCompatible: false,
        compatibilityNote: `Formato ${ext.toUpperCase()} catalogado; requiere verificación o conversión a copia MP4 H.264/AAC.`,
      };
    case '.mp3':
      return { mediaType: 'audio', mimeType: 'audio/mpeg', playbackCompatible: true };
    case '.m4a':
      return { mediaType: 'audio', mimeType: 'audio/mp4', playbackCompatible: true };
    case '.wav':
      return { mediaType: 'audio', mimeType: 'audio/wav', playbackCompatible: true };
    case '.ogg':
      return { mediaType: 'audio', mimeType: 'audio/ogg', playbackCompatible: true };
    case '.flac':
      return { mediaType: 'audio', mimeType: 'audio/flac', playbackCompatible: true };
    case '.pdf':
      return { mediaType: 'pdf', mimeType: 'application/pdf', playbackCompatible: true };
    default:
      return {
        mediaType: 'other',
        mimeType: 'application/octet-stream',
        playbackCompatible: false,
        compatibilityNote: `Extensión no reproducible directamente (${ext || 'sin extensión'}).`,
      };
  }
}

export function formatDurationSeconds(totalSec: number): string {
  if (!Number.isFinite(totalSec) || totalSec < 0) return '00:00';
  const rounded = Math.floor(totalSec);
  const hours = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatMinutesLabel(minutes: number | null): string {
  if (minutes === null || minutes === undefined) return 'Sin tiempo asignado';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0) return `${minutes} min (${h} h ${m} min)`;
  return `${minutes} min`;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export const DEFAULT_SHORTCUTS: ShortcutConfig = {
  projectPrepared: 'F9',
  toggleBlack: 'F10',
  nextProgramCue: 'Ctrl+ArrowRight',
  prevProgramCue: 'Ctrl+ArrowLeft',
  stopAllAudio: 'Ctrl+Shift+M',
  focusSearch: 'Ctrl+F',
};

export const DEFAULT_BIBLE_STYLE: BibleStyleConfig = {
  id: 'bib-tpl-default',
  name: 'JA Azul Marino Solemne',
  fontFamily: "'Segoe UI Variable Display', 'Segoe UI', sans-serif",
  fontSize: 3.6,
  fontWeight: 'semibold',
  textColor: '#F5F7FA',
  lineHeight: 1.45,
  textAlign: 'center',
  verticalAlign: 'center',
  safeMarginPct: 8,
  plateColor: '#071B35',
  plateOpacity: 0.72,
  backgroundType: 'gradient',
  backgroundColor: '#071B35',
  backgroundGradient: 'radial-gradient(circle at 50% 25%, #12315c 0%, #071b35 72%, #041021 100%)',
  backgroundOpacity: 1,
  showReference: true,
  showVersion: true,
  versesPerSlide: 1,
};

export function createDefaultSettings(managedMediaRoot = ''): Settings {
  return {
    libraryRoot: null,
    multimediaRoots: [],
    hymnalRoots: [],
    cantosRoots: [],
    backgroundsRoots: [],
    managedMediaRoot,
    preferredPrincipalDisplayId: null,
    transitionMs: 450,
    defaultAspectFit: 'contain',
    doubleClickToProject: false, // Section 2.1: NEVER emit on double-click by default
    audioOutputDeviceId: 'default',
    masterVolume: 0.9,
    sceneVolume: 1.0,
    soloAudioVolume: 0.7,
    bgmDuckPolicy: 'duck',
    bgmFadeMs: 400,
    hymnEndBehavior: 'hold-last-frame',
    defaultLogoAssetId: 'logos.ja',
    shortcuts: { ...DEFAULT_SHORTCUTS },
    theme: 'dark',
    lastOpenedProgramId: null,
    manualPdfPath: null,
    customAppIconPath: null,
  };
}

export function isEditableElement(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as HTMLElement;
  const tag = (el.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  return false;
}
