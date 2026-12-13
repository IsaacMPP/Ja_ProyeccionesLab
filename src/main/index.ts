import { app, BrowserWindow, desktopCapturer, dialog, ipcMain, nativeImage, protocol, screen, session, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import type {
  Asset,
  BibleStyleConfig,
  BibleVerse,
  BibleVersion,
  Candidate,
  DisplayInfo,
  HymnalCollectionId,
  HymnalMediaItem,
  ManualTextSlideData,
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
import {
  detectMediaTypeFromExtension,
  generateId,
  normalizeRelativePath,
  normalizeSearchText,
} from '../shared/utils';
import { canExecuteAutoPublish, resolvePlaylistStep } from '../shared/playlistEngine';
import { parseBibleContent } from '../shared/bibleParser';
import { JaProyeccionesDatabase } from './database';
import {
  parseHymnFilename,
  scanMultipleHymnalRoots,
  scanMultipleHymnalRootsAsync,
  sortHymnalItemsNaturally,
} from './hymnalScanner';
import { scanAdditionalMultimediaFolders, scanLibraryDirectory } from './libraryScanner';
import {
  ContentDedupeIndex,
  filterValidPlaylistEntries,
  findExistingDuplicateAsset,
} from './assetDedupe';
import { importPowerPointPresentation } from './pptxImporter';
import { RemoteControlServer } from './remoteControlServer';
import {
  ensureCompatibleMp4Path,
  getCachedVideoPosterPath,
  needsVideoTranscode,
} from './aviTranscoder';
import { LOCAL_REHEARSAL_OUTPUT_ID, OutputRouter } from './outputRouter';
import { createSplashWindow } from './splashScreen';
import {
  ensurePortableFolders,
  resolvePortableLayout,
  syncPortableFoldersAsync,
  type PortableLayout,
} from './portableManager';
import {
  isSupportedMediaExtension,
  resolveSafePathWithinRoot,
  validateExplicitFilePath,
} from './security';

// Allow unattended video & official YouTube playback on projection displays without clicking on the projector
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// Detect Portable Mode BEFORE single-instance lock & app.whenReady()
const portableLayout: PortableLayout = resolvePortableLayout({
  execPath: process.execPath,
  defaultUserData: app.getPath('userData'),
});
ensurePortableFolders(portableLayout);
if (portableLayout.isPortable) {
  app.setPath('userData', portableLayout.systemDir);
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'ja-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
    },
  },
]);

// Enforce single instance (Section 14)
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;
const outputWindows = new Map<string, BrowserWindow>();
const forceDestroyOutputIds = new Set<string>();
let isAppQuitting = false;
let db: JaProyeccionesDatabase;
let router: OutputRouter;
let remoteServer: RemoteControlServer | null = null;
const freezeSnapshots = new Map<string, Buffer>();

async function captureOutputWindowFrame(outputId: string): Promise<string | null> {
  try {
    const win = outputWindows.get(outputId);
    if (win && !win.isDestroyed() && win.isVisible()) {
      const captured = await win.webContents.capturePage();
      if (!captured.isEmpty()) {
        const jpegBuf = captured.toJPEG(90);
        freezeSnapshots.set(outputId, jpegBuf);
        return `ja-media://freeze/${encodeURIComponent(outputId)}?v=${Date.now()}`;
      }
    }
  } catch {
    // Graceful fallback if window is not visible or capture fails
  }
  return null;
}

async function captureOutputFrameAsDataUrl(outputId: string): Promise<string | null> {
  const out = router?.getState().outputs.find((o) => o.id === outputId);
  if (out?.isFrozen) {
    const cached = freezeSnapshots.get(outputId);
    if (cached) return `data:image/jpeg;base64,${cached.toString('base64')}`;
  }
  try {
    const win = outputWindows.get(outputId);
    if (win && !win.isDestroyed() && win.isVisible()) {
      const captured = await win.webContents.capturePage();
      if (!captured.isEmpty()) {
        return `data:image/jpeg;base64,${captured.toJPEG(88).toString('base64')}`;
      }
    }
  } catch {
    // Graceful fallback if window is hidden or capture fails
  }
  return null;
}

function broadcastRemoteStatus(status: RemoteControlStatus): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('remote:statusChanged', status);
  }
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send('remote:statusChanged', status);
  }
}

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

function getPreloadPath(): string {
  return path.join(__dirname, 'preload.cjs');
}

function getWasmPath(): string {
  const packaged = path.join(process.resourcesPath, 'sql-wasm.wasm');
  if (fs.existsSync(packaged)) return packaged;
  const local = path.join(__dirname, 'sql-wasm.wasm');
  if (fs.existsSync(local)) return local;
  return path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
}

function getDefaultAppIconPath(): string | null {
  const candidates = [
    path.resolve(app.getAppPath(), 'build', 'icon.png'),
    path.join(process.resourcesPath, 'resources', 'default-app-icon.png'),
    path.resolve(app.getAppPath(), 'resources', 'default-app-icon.png'),
    path.resolve('build', 'icon.png'),
    path.resolve('resources', 'default-app-icon.png'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function getEffectiveAppIconPath(): string | null {
  try {
    const custom = db?.getSettings()?.customAppIconPath;
    if (custom && fs.existsSync(custom)) return custom;
  } catch {
    // db not initialized yet (during initial splash startup)
  }
  return getDefaultAppIconPath();
}

function applyWindowIcon(iconPath: string | null): void {
  const effective = iconPath && fs.existsSync(iconPath) ? iconPath : getDefaultAppIconPath();
  if (!effective) return;
  try {
    const img = nativeImage.createFromPath(effective);
    if (!img.isEmpty()) {
      if (process.platform === 'darwin') {
        app.dock?.setIcon(img);
      } else {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.setIcon(img);
        }
        if (settingsWindow && !settingsWindow.isDestroyed()) {
          settingsWindow.setIcon(img);
        }
      }
    }
  } catch {
    // Ignore unsupported icon formats safely
  }
}

function getDialogParentWindow(): BrowserWindow | null {
  if (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.isFocused()) {
    return settingsWindow;
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    return mainWindow;
  }
  return settingsWindow && !settingsWindow.isDestroyed() ? settingsWindow : null;
}

function getManualPdfPath(): string | null {
  const candidates = [
    path.join(process.resourcesPath, 'resources', 'MANUAL DE CEREMONIAS DE CLUBES JA - UMSE.pdf'),
    path.resolve(app.getAppPath(), 'resources', 'MANUAL DE CEREMONIAS DE CLUBES JA - UMSE.pdf'),
    path.resolve('resources', 'MANUAL DE CEREMONIAS DE CLUBES JA - UMSE.pdf'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  const custom = db?.getSettings()?.manualPdfPath;
  return custom && fs.existsSync(custom) ? custom : null;
}

function getAllDisplayInfos(): DisplayInfo[] {
  const primary = screen.getPrimaryDisplay();
  return screen.getAllDisplays().map((d, idx) => ({
    id: d.id,
    label: d.label || `Pantalla ${idx + 1}`,
    width: d.bounds.width,
    height: d.bounds.height,
    x: d.bounds.x,
    y: d.bounds.y,
    scaleFactor: d.scaleFactor,
    isPrimary: d.id === primary.id,
  }));
}

function resolveAssetPhysicalPath(asset: Asset): { ok: boolean; filePath?: string; error?: string } {
  const settings = db.getSettings();
  if (asset.managedPath) {
    const check = validateExplicitFilePath(asset.managedPath);
    return check.ok ? { ok: true, filePath: check.resolvedPath } : { ok: false, error: check.error };
  }
  if (asset.relativePath) {
    const baseRoot = asset.rootPath || settings.libraryRoot;
    if (!baseRoot) return { ok: false, error: 'Carpeta raíz no vinculada.' };
    const check = resolveSafePathWithinRoot(baseRoot, asset.relativePath);
    return check.ok ? { ok: true, filePath: check.resolvedPath } : { ok: false, error: check.error };
  }
  if (asset.externalPath) {
    const check = validateExplicitFilePath(asset.externalPath);
    return check.ok ? { ok: true, filePath: check.resolvedPath } : { ok: false, error: check.error };
  }
  return { ok: false, error: 'Recurso pendiente de vincular.' };
}

function createMediaStreamResponse(filePath: string, mimeType: string, request: Request): Response {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Range, Content-Length',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const stat = fs.statSync(filePath);
  const total = stat.size;

  if (request.method === 'HEAD') {
    return new Response(null, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': mimeType,
        'Content-Length': String(total),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
      },
    });
  }

  const rangeHeader = request.headers.get('range');
  const STREAM_CHUNK_SIZE = 512 * 1024; // 512 KB chunks: faster streaming on USB drives & older HDDs

  if (rangeHeader) {
    const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
    if (match) {
      const start = match[1] ? parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
      if (start >= total || start > end) {
        return new Response(null, {
          status: 416,
          headers: { ...corsHeaders, 'Content-Range': `bytes */${total}` },
        });
      }
      const stream = fs.createReadStream(filePath, { start, end, highWaterMark: STREAM_CHUNK_SIZE });
      request.signal?.addEventListener('abort', () => stream.destroy(), { once: true });
      return new Response(Readable.toWeb(stream) as ReadableStream, {
        status: 206,
        headers: {
          ...corsHeaders,
          'Content-Type': mimeType,
          'Content-Length': String(end - start + 1),
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-store',
        },
      });
    }
  }

  const fullStream = fs.createReadStream(filePath, { highWaterMark: STREAM_CHUNK_SIZE });
  request.signal?.addEventListener('abort', () => fullStream.destroy(), { once: true });
  return new Response(Readable.toWeb(fullStream) as ReadableStream, {
    status: 200,
    headers: {
      ...corsHeaders,
      'Content-Type': mimeType,
      'Content-Length': String(total),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
    },
  });
}

async function serveMediaFileResponse(
  filePath: string,
  mimeType: string,
  request: Request,
  parsedUrl: URL
): Promise<Response> {
  if (parsedUrl.searchParams.get('poster') === '1') {
    const posterPath = await getCachedVideoPosterPath(
      filePath,
      db.getSettings().managedMediaRoot
    );
    if (posterPath && fs.existsSync(posterPath)) {
      const data = fs.readFileSync(posterPath);
      return new Response(data, {
        status: 200,
        headers: {
          'Content-Type': 'image/jpeg',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }
    return new Response('Miniatura no disponible', { status: 404 });
  }

  if (needsVideoTranscode(filePath)) {
    const mp4Path = await ensureCompatibleMp4Path({
      sourceFilePath: filePath,
      cacheRootDir: db.getSettings().managedMediaRoot,
      onStatus: (active, detail) => {
        sendProgress(
          active
            ? {
                active: true,
                title: 'Preparando video AVI nativo',
                detail,
                current: 50,
                total: 100,
                percent: null,
              }
            : { active: false, title: '', detail: '', current: 100, total: 100, percent: 100 }
        );
      },
    });
    return createMediaStreamResponse(mp4Path, 'video/mp4', request);
  }

  return createMediaStreamResponse(filePath, mimeType, request);
}

function registerMediaProtocol(): void {
  protocol.handle('ja-media', async (request) => {
    try {
      const parsed = new URL(request.url);

      if (parsed.hostname === 'freeze') {
        const outId = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
        const buf = freezeSnapshots.get(outId);
        if (!buf) return new Response('Captura congelada no encontrada', { status: 404 });
        return new Response(new Uint8Array(buf), {
          status: 200,
          headers: {
            'Content-Type': 'image/jpeg',
            'Cache-Control': 'no-store',
          },
        });
      }

      if (parsed.hostname === 'manual') {
        const pdfPath = getManualPdfPath();
        if (!pdfPath) return new Response('Manual PDF no encontrado', { status: 404 });
        return createMediaStreamResponse(pdfPath, 'application/pdf', request);
      }

      if (parsed.hostname === 'asset') {
        const assetId = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
        const asset = db.getAsset(assetId);
        if (!asset) return new Response('Recurso no registrado', { status: 404 });
        const resolved = resolveAssetPhysicalPath(asset);
        if (!resolved.ok || !resolved.filePath) {
          return new Response(resolved.error || 'Archivo no accesible', { status: 404 });
        }
        return await serveMediaFileResponse(
          resolved.filePath,
          asset.mimeType || 'application/octet-stream',
          request,
          parsed
        );
      }

      if (parsed.hostname === 'app-icon') {
        const iconPath = getEffectiveAppIconPath();
        if (!iconPath) return new Response('Icono no disponible', { status: 404 });
        const ext = path.extname(iconPath).toLowerCase();
        const mime =
          ext === '.ico'
            ? 'image/x-icon'
            : ext === '.jpg' || ext === '.jpeg'
            ? 'image/jpeg'
            : ext === '.webp'
            ? 'image/webp'
            : 'image/png';
        const data = fs.readFileSync(iconPath);
        return new Response(data, {
          status: 200,
          headers: { 'Content-Type': mime, 'Cache-Control': 'no-store' },
        });
      }

      if (parsed.hostname === 'hymnal-item') {
        const itemId = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
        const allItems = db.listHymnalItems();
        const item = allItems.find((h) => h.id === itemId);
        if (!item) return new Response('Himno/canto no registrado', { status: 404 });
        const check = resolveSafePathWithinRoot(item.rootPath, item.relativePath);
        if (!check.ok || !check.resolvedPath) {
          return new Response(check.error || 'Archivo no accesible', { status: 403 });
        }
        return await serveMediaFileResponse(
          check.resolvedPath,
          item.mimeType || 'video/mp4',
          request,
          parsed
        );
      }

      return new Response('Recurso no autorizado', { status: 403 });
    } catch (err) {
      return new Response(`Error de medio: ${(err as Error).message}`, { status: 500 });
    }
  });
}

function broadcastLiveState(): void {
  const state = router.getState();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('live:stateChanged', state);
  }
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send('live:stateChanged', state);
  }
  for (const win of outputWindows.values()) {
    if (!win.isDestroyed()) {
      win.webContents.send('live:stateChanged', state);
    }
  }
}

function broadcastDataChanged(reason: string): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app:dataChanged', reason);
  }
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send('app:dataChanged', reason);
  }
  for (const win of outputWindows.values()) {
    if (!win.isDestroyed()) {
      win.webContents.send('app:dataChanged', reason);
    }
  }
}

function sendProgress(progress: OperationProgress): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app:progress', progress);
  }
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send('app:progress', progress);
  }
}

function openSettingsWindow(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    if (settingsWindow.isMinimized()) settingsWindow.restore();
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  const iconPath = getEffectiveAppIconPath();
  settingsWindow = new BrowserWindow({
    width: 1060,
    height: 700,
    minWidth: 740,
    minHeight: 500,
    parent: mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined,
    modal: false,
    show: false,
    title: 'Configuración — JA Proyecciones Lab',
    icon: iconPath ?? undefined,
    backgroundColor: '#061224',
    autoHideMenuBar: true,
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  hardenWindowSecurity(settingsWindow);

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    settingsWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}/index.html?window=settings`);
  } else {
    settingsWindow.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'), {
      query: { window: 'settings' },
    });
  }

  settingsWindow.once('ready-to-show', () => {
    settingsWindow?.show();
    settingsWindow?.focus();
  });

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

const yieldTick = () => new Promise<void>((resolve) => setImmediate(resolve));

function hardenWindowSecurity(win: BrowserWindow): void {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    const allowedDev = isDev && url.startsWith('http://localhost:5173');
    const allowedFile = url.startsWith('file://');
    if (!allowedDev && !allowedFile) event.preventDefault();
  });
}

function createMainWindow(): void {
  const iconPath = getEffectiveAppIconPath();
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 840,
    minHeight: 580,
    show: false,
    title: portableLayout.isPortable
      ? 'JA Proyecciones Lab (Portable) — Consola de Producción'
      : 'JA Proyecciones — Consola de Producción (Experimental)',
    icon: iconPath ?? undefined,
    backgroundColor: '#061224',
    autoHideMenuBar: true,
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  hardenWindowSecurity(mainWindow);

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}/index.html`);
  } else {
    mainWindow.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    if (process.platform !== 'darwin') {
      isAppQuitting = true;
    }
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.close();
    }
    for (const [id, win] of Array.from(outputWindows.entries())) {
      forceDestroyOutputIds.add(id);
      if (!win.isDestroyed()) win.destroy();
    }
    outputWindows.clear();
    forceDestroyOutputIds.clear();
    mainWindow = null;
  });
}

function openOutputWindow(outputId: string) {
  const state = router.getState();
  const out = state.outputs.find((o) => o.id === outputId);
  if (!out) return router.setError('Salida no encontrada.');
  if (out.role === 'operator') {
    return router.setError(
      'Protección activa: esa pantalla está asignada como consola del operador. Cambia su rol explícitamente si deseas proyectar ahí.'
    );
  }
  if (!out.connected) {
    return router.setError(`La pantalla «${out.label}» está desconectada.`);
  }

  const displays = screen.getAllDisplays();
  const targetDisplay =
    displays.find((d) => d.id === out.displayId) ?? screen.getPrimaryDisplay();
  const isRehearsalWin = out.windowMode === 'rehearsal-window';

  const existing = outputWindows.get(outputId);
  if (existing && !existing.isDestroyed()) {
    // Re-show the live hidden output window so audio & video continue seamlessly without any drop!
    if (!isRehearsalWin) {
      existing.setBounds(targetDisplay.bounds);
      if (process.platform === 'darwin') {
        existing.setAlwaysOnTop(true, 'screen-saver');
        existing.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
      } else if (!existing.isFullScreen()) {
        existing.setFullScreen(true);
      }
    }
    existing.show();
    return router.setOutputAction(outputId, { type: 'set-visible', visible: true });
  }

  const isMacBorderlessFullscreen = process.platform === 'darwin' && !isRehearsalWin;

  const win = new BrowserWindow({
    x: isRehearsalWin ? targetDisplay.bounds.x + 70 : targetDisplay.bounds.x,
    y: isRehearsalWin ? targetDisplay.bounds.y + 60 : targetDisplay.bounds.y,
    width: isRehearsalWin ? 960 : targetDisplay.bounds.width,
    height: isRehearsalWin ? 540 : targetDisplay.bounds.height,
    frame: isRehearsalWin,
    fullscreen: !isRehearsalWin && !isMacBorderlessFullscreen,
    movable: isRehearsalWin,
    resizable: isRehearsalWin,
    hasShadow: isRehearsalWin,
    enableLargerThanScreen: isMacBorderlessFullscreen,
    autoHideMenuBar: true,
    icon: getEffectiveAppIconPath() ?? undefined,
    backgroundColor: '#000000',
    title: `JA Proyecciones — ${out.label}`,
    skipTaskbar: !isRehearsalWin,
    alwaysOnTop: !isRehearsalWin,
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  if (isMacBorderlessFullscreen) {
    win.setBounds(targetDisplay.bounds);
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  hardenWindowSecurity(win);

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(
      `${process.env.VITE_DEV_SERVER_URL}/projection.html?outputId=${encodeURIComponent(outputId)}`
    );
  } else {
    win.loadFile(path.join(app.getAppPath(), 'dist', 'projection.html'), {
      query: { outputId },
    });
  }

  win.webContents.on('did-finish-load', () => {
    broadcastLiveState();
  });

  // Hide instead of destroying when the operator closes the projection window (X / Esc / Cerrar):
  // keeps audio & video playing continuously in the background and resumes at the exact frame on reopen!
  win.on('close', (event) => {
    if (!isAppQuitting && !forceDestroyOutputIds.has(outputId)) {
      event.preventDefault();
      win.hide();
      router.setOutputAction(outputId, { type: 'set-visible', visible: false });
    }
  });

  win.on('closed', () => {
    outputWindows.delete(outputId);
    forceDestroyOutputIds.delete(outputId);
    router.setOutputAction(outputId, { type: 'set-visible', visible: false });
  });

  outputWindows.set(outputId, win);
  return router.setOutputAction(outputId, { type: 'set-visible', visible: true });
}

function closeOutputWindow(outputId: string, destroy = false) {
  const win = outputWindows.get(outputId);
  if (win && !win.isDestroyed()) {
    if (destroy) {
      forceDestroyOutputIds.add(outputId);
      win.close();
      outputWindows.delete(outputId);
    } else {
      // Hide keeps playback & audio alive with zero interruption until explicitly stopped or reopened
      win.hide();
    }
  } else if (destroy) {
    outputWindows.delete(outputId);
  }
  return router.setOutputAction(outputId, { type: 'set-visible', visible: false });
}

function buildSceneFromPlaylistEntry(entry: PlaylistEntry): ScenePayload {
  if (entry.kind === 'youtube' && entry.youtubeId) {
    return {
      id: `pl-yt-${entry.id}`,
      label: entry.title,
      type: 'youtube',
      aspectFit: 'contain',
      youtube: {
        videoId: entry.youtubeId,
        title: entry.title,
        embedUrl: `https://www.youtube-nocookie.com/embed/${entry.youtubeId}?rel=0&modestbranding=1`,
        originalUrl: `https://www.youtube.com/watch?v=${entry.youtubeId}`,
      },
    };
  }
  const mediaUrl =
    entry.mediaUrl ||
    (entry.hymnalItemId
      ? `ja-media://hymnal-item/${encodeURIComponent(entry.hymnalItemId)}`
      : entry.assetId
        ? `ja-media://asset/${encodeURIComponent(entry.assetId)}`
        : undefined);

  return {
    id: `pl-${entry.id}`,
    label: entry.title,
    type: entry.kind === 'audio' || entry.audioOnly ? 'asset-audio' : 'asset-video',
    assetId: entry.assetId,
    mediaUrl,
    aspectFit: 'contain',
  };
}

function executePlaylistEntry(playlist: Playlist, entry: PlaylistEntry, publishNow: boolean) {
  const currentToken = router.getState().playlistRuntime.runToken + 1;

  // Audio-only entry plays exclusively in global Solo Audio channel without altering visual outputs (T16)!
  if (entry.audioOnly || entry.kind === 'audio') {
    const mediaUrl =
      entry.mediaUrl ||
      (entry.kind === 'youtube' && entry.youtubeId
        ? `https://www.youtube-nocookie.com/embed/${entry.youtubeId}?rel=0&modestbranding=1`
        : entry.hymnalItemId
          ? `ja-media://hymnal-item/${encodeURIComponent(entry.hymnalItemId)}`
          : entry.assetId
            ? `ja-media://asset/${encodeURIComponent(entry.assetId)}`
            : null);
    router.updatePlaylistRuntime({
      activePlaylistId: playlist.id,
      activeEntryId: entry.id,
      playing: true,
      runToken: currentToken,
      lastStatusMessage: `Solo audio: ${entry.title}`,
    });
    return router.controlSoloAudio({
      action: 'load',
      assetId: entry.assetId ?? entry.hymnalItemId ?? null,
      mediaUrl,
      title: entry.title,
      loop: Boolean(entry.loopVideo),
    });
  }

  const scene = buildSceneFromPlaylistEntry(entry);
  router.setPreviewScene(scene);

  if (publishNow) {
    const targets =
      playlist.targetOutputIds.length > 0
        ? playlist.targetOutputIds
        : router.getState().selectedTargetOutputIds;
    router.updatePlaylistRuntime({
      activePlaylistId: playlist.id,
      activeEntryId: entry.id,
      playing: true,
      runToken: currentToken,
      lastStatusMessage: `Emitiendo: ${entry.title}`,
    });
    return router.publishToOutputs({ scene, targetOutputIds: targets });
  }

  return router.updatePlaylistRuntime({
    activePlaylistId: playlist.id,
    activeEntryId: entry.id,
    playing: false,
    runToken: currentToken,
    lastStatusMessage: `Preparado en Vista Previa: ${entry.title} (envío manual)`,
  });
}

function handleOutputMediaEof(outputId: string, endedSessionId: string): void {
  const st = router.getState();
  const runtime = st.playlistRuntime;
  if (!runtime.activePlaylistId || !runtime.playing) {
    router.applyEndedMediaFallback(endedSessionId);
    return;
  }
  const playlist = db.getPlaylist(runtime.activePlaylistId);
  if (!playlist) {
    router.applyEndedMediaFallback(endedSessionId);
    return;
  }

  // Only react to EOF from one of the playlist's outputs (never preview!)
  if (
    playlist.targetOutputIds.length > 0 &&
    !playlist.targetOutputIds.includes(outputId)
  ) {
    router.applyEndedMediaFallback(endedSessionId);
    return;
  }

  const expectedToken = runtime.runToken;
  const step = resolvePlaylistStep({
    playlist,
    runtime,
    direction: 'next',
    triggeredBy: 'eof',
  });

  if (step.action === 'stop' || !step.nextEntry) {
    router.updatePlaylistRuntime({
      playing: false,
      lastStatusMessage: step.reason ?? 'Fin de la lista.',
    });
    router.applyEndedMediaFallback(endedSessionId);
    return;
  }

  if (step.action === 'prepare-only') {
    const scene = buildSceneFromPlaylistEntry(step.nextEntry);
    router.setPreviewScene(scene);
    router.updatePlaylistRuntime({
      activeEntryId: step.nextEntry.id,
      playedIdsInShuffleRound: step.nextPlayedInRound,
      playing: false,
      lastStatusMessage: `Siguiente preparado en previa: ${step.nextEntry.title}`,
    });
    router.applyEndedMediaFallback(endedSessionId);
    return;
  }

  if (step.action === 'publish-and-play') {
    const outMap = new Map(
      router.getState().outputs.map((o) => [
        o.id,
        { connected: o.connected, isFrozen: o.isFrozen, role: o.role },
      ])
    );
    const guard = canExecuteAutoPublish({
      playlist,
      expectedRunToken: expectedToken,
      currentRuntime: router.getState().playlistRuntime,
      availableOutputMap: outMap,
    });
    if (!guard.allowed) {
      router.updatePlaylistRuntime({
        playing: false,
        lastStatusMessage: guard.reason ?? 'Auto-publicación cancelada por seguridad.',
      });
      router.applyEndedMediaFallback(endedSessionId);
      return;
    }
    router.updatePlaylistRuntime({ playedIdsInShuffleRound: step.nextPlayedInRound });
    executePlaylistEntry(playlist, step.nextEntry, true);
  }
}

function registerDisplayListeners(): void {
  const onChange = () => {
    const infos = getAllDisplayInfos();
    const state = router.reconcileDisplays(infos);
    // Close any output window whose physical monitor disconnected (protect laptop!)
    for (const out of state.outputs) {
      if (!out.connected && outputWindows.has(out.id)) {
        closeOutputWindow(out.id, true);
      } else if (out.connected && outputWindows.has(out.id) && out.windowMode === 'fullscreen') {
        // Adjust bounds on rotation/DPI change (T07)
        const disp = screen.getAllDisplays().find((d) => d.id === out.displayId);
        const win = outputWindows.get(out.id);
        if (disp && win && !win.isDestroyed()) {
          win.setBounds(disp.bounds);
        }
      }
    }
  };

  screen.on('display-added', onChange);
  screen.on('display-removed', onChange);
  screen.on('display-metrics-changed', onChange);
}

function parseBibleFileContent(filePath: string): { version: BibleVersion; verses: BibleVerse[] } {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return parseBibleContent(raw, path.basename(filePath));
}

function getExcludedRootsForMultimedia(settings: Settings): string[] {
  return [...settings.hymnalRoots, ...settings.cantosRoots, ...settings.backgroundsRoots];
}

function registerIpcHandlers(): void {
  ipcMain.handle('app:getInfo', () => {
    const manualPath = getManualPdfPath();
    const customIcon = db.getSettings().customAppIconPath;
    return {
      version: app.getVersion(),
      appId: 'mx.japroyecciones.lab',
      platform: process.platform,
      userDataPath: app.getPath('userData'),
      isPortable: portableLayout.isPortable,
      portableDataRoot: portableLayout.dataRoot,
      customIconUrl:
        customIcon && fs.existsSync(customIcon)
          ? `ja-media://app-icon/current?v=${fs.statSync(customIcon).mtimeMs}`
          : null,
      manualPdfAvailable: Boolean(manualPath),
      manualPdfUrl: manualPath ? 'ja-media://manual/umse-2026.pdf' : null,
      recoveredFromSession: db.recoveredFromUncleanExit,
    };
  });

  ipcMain.handle('app:openPortableFolder', async (_evt, subfolder?: string) => {
    ensurePortableFolders(portableLayout);
    const target = subfolder
      ? path.join(portableLayout.dataRoot, subfolder)
      : portableLayout.dataRoot;
    const safeTarget = target.startsWith(portableLayout.dataRoot) ? target : portableLayout.dataRoot;
    fs.mkdirSync(safeTarget, { recursive: true });
    await shell.openPath(safeTarget);
  });

  ipcMain.handle('app:syncPortableFolders', async () => {
    const res = await syncPortableFoldersAsync(portableLayout, db, (p) => sendProgress(p));
    broadcastDataChanged('sync-portable');
    return res;
  });

  ipcMain.handle('app:openSettingsWindow', () => {
    openSettingsWindow();
  });

  ipcMain.handle('app:closeSettingsWindow', () => {
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.close();
    }
  });

  ipcMain.handle('app:pickCustomAppIcon', async () => {
    const parent = getDialogParentWindow();
    if (!parent) return { ok: false, iconUrl: null };
    const res = await dialog.showOpenDialog(parent, {
      title: 'Elegir icono del sistema (.png / .ico / .jpg / .webp)',
      properties: ['openFile'],
      filters: [{ name: 'Iconos e imágenes', extensions: ['png', 'ico', 'jpg', 'jpeg', 'webp'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return { ok: false, iconUrl: null };
    const src = res.filePaths[0];
    const check = validateExplicitFilePath(src);
    if (!check.ok || !check.resolvedPath) return { ok: false, iconUrl: null };
    ensurePortableFolders(portableLayout);
    const ext = path.extname(check.resolvedPath).toLowerCase() || '.png';
    const dest = path.join(portableLayout.iconosDir, `custom-icon${ext}`);
    fs.copyFileSync(check.resolvedPath, dest);
    db.updateSettings({ customAppIconPath: dest });
    applyWindowIcon(dest);
    broadcastDataChanged('app-icon');
    return {
      ok: true,
      iconUrl: `ja-media://app-icon/current?v=${Date.now()}`,
      filePath: dest,
    };
  });

  ipcMain.handle('app:resetCustomAppIcon', () => {
    db.updateSettings({ customAppIconPath: null });
    applyWindowIcon(null);
    broadcastDataChanged('app-icon');
    return { ok: true, iconUrl: null };
  });

  ipcMain.handle('settings:get', () => db.getSettings());
  const resolveVisualMediaKind = (assetId: string | null | undefined): 'image' | 'video' | null => {
    if (!assetId) return null;
    const asset = db.getAsset(assetId);
    if (!asset) return 'image';
    return asset.mediaType === 'video' ? 'video' : 'image';
  };
  ipcMain.handle('settings:update', (_evt, patch: Partial<Settings>) => {
    const updated = db.updateSettings(patch);
    if (patch.transitionMs !== undefined) router.setTransitionMs(patch.transitionMs);
    if (patch.masterVolume !== undefined) router.setMasterVolume(patch.masterVolume);
    if (patch.bgmDuckPolicy !== undefined) {
      router.controlSoloAudio({ action: 'duck-policy', duckPolicy: patch.bgmDuckPolicy });
    }
    if (patch.hymnEndBehavior !== undefined) router.setHymnEndBehavior(patch.hymnEndBehavior);
    if (patch.defaultLogoAssetId !== undefined) {
      router.setDefaultLogo(
        patch.defaultLogoAssetId ?? null,
        resolveVisualMediaKind(patch.defaultLogoAssetId)
      );
    }
    if (patch.defaultIdleBackgroundAssetId !== undefined) {
      router.setDefaultIdleBackground(
        patch.defaultIdleBackgroundAssetId ?? null,
        resolveVisualMediaKind(patch.defaultIdleBackgroundAssetId)
      );
    }
    broadcastDataChanged('settings');
    return updated;
  });

  ipcMain.handle('dialog:selectFolder', async (_evt, title?: string) => {
    const parent = getDialogParentWindow();
    if (!parent) return null;
    const res = await dialog.showOpenDialog(parent, {
      title: title || 'Seleccionar carpeta',
      properties: ['openDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return res.filePaths[0];
  });

  // ---- CEREMONIAL & MULTIMEDIA LIBRARY ----
  ipcMain.handle('assets:list', () => db.listAssets());

  ipcMain.handle('assets:scanCeremonial', async (_evt, rootPath?: string) => {
    const settings = db.getSettings();
    const targetRoot = rootPath || settings.libraryRoot;
    if (!targetRoot || !fs.existsSync(targetRoot)) {
      throw new Error('La carpeta raíz ceremonial no existe o no es accesible.');
    }
    sendProgress({ active: true, title: 'Escaneando inventario ceremonial', detail: targetRoot, current: 20, total: 100, percent: 20 });
    await yieldTick();
    db.beginBatch();
    try {
      db.updateSettings({ libraryRoot: targetRoot });
      const outcome = scanLibraryDirectory(
        targetRoot,
        db.listAssets(),
        getExcludedRootsForMultimedia(settings)
      );
      sendProgress({ active: true, title: 'Guardando inventario ceremonial', detail: `${outcome.matchedCatalogCount}/22 detectados...`, current: 85, total: 100, percent: 85 });
      await yieldTick();
      db.bulkSaveAssets(outcome.updatedAssets);
      return {
        rootPath: outcome.rootPath,
        matchedCatalogCount: outcome.matchedCatalogCount,
        missingCatalogCount: outcome.missingCatalogCount,
        additionalScannedCount: outcome.additionalScannedCount,
        excludedOverlapCount: outcome.excludedOverlapCount,
        ignoredCount: outcome.ignoredCount,
        assets: outcome.updatedAssets,
      };
    } finally {
      await db.endBatchAsync();
      sendProgress({ active: false, title: '', detail: '', current: 100, total: 100, percent: 100 });
    }
  });

  ipcMain.handle('assets:addMultimediaFolder', async (_evt, folderPath?: string) => {
    let target = folderPath;
    if (!target && mainWindow) {
      const res = await dialog.showOpenDialog(mainWindow, {
        title: 'Agregar carpeta a Multimedia',
        properties: ['openDirectory'],
      });
      if (res.canceled || res.filePaths.length === 0) return db.listAssets();
      target = res.filePaths[0];
    }
    if (!target) return db.listAssets();
    sendProgress({ active: true, title: 'Escaneando carpeta Multimedia', detail: target, current: 20, total: 100, percent: 20 });
    await yieldTick();
    db.beginBatch();
    try {
      const settings = db.getSettings();
      const nextRoots = Array.from(new Set([...settings.multimediaRoots, target]));
      db.updateSettings({ multimediaRoots: nextRoots });
      const updated = scanAdditionalMultimediaFolders(
        nextRoots,
        getExcludedRootsForMultimedia(settings),
        db.listAssets()
      );
      sendProgress({ active: true, title: 'Guardando índice Multimedia', detail: `${updated.length} recursos...`, current: 85, total: 100, percent: 85 });
      await yieldTick();
      db.bulkSaveAssets(updated);
      return updated;
    } finally {
      await db.endBatchAsync();
      sendProgress({ active: false, title: '', detail: '', current: 100, total: 100, percent: 100 });
    }
  });

  ipcMain.handle('assets:removeMultimediaFolder', async (_evt, folderPath: string) => {
    db.beginBatch();
    try {
      const settings = db.getSettings();
      const nextRoots = settings.multimediaRoots.filter((r) => r !== folderPath);
      db.updateSettings({ multimediaRoots: nextRoots });
      // Permanently delete DB references from that unlinked folder without deleting disk files (T14)
      return db.deleteAssetsByRoot(folderPath);
    } finally {
      await db.endBatchAsync();
    }
  });

  ipcMain.handle('assets:rescanMultimedia', async () => {
    sendProgress({ active: true, title: 'Reescaneando Multimedia', detail: 'Revisando carpetas vinculadas...', current: 30, total: 100, percent: 30 });
    await yieldTick();
    db.beginBatch();
    try {
      const settings = db.getSettings();
      const updated = scanAdditionalMultimediaFolders(
        settings.multimediaRoots,
        getExcludedRootsForMultimedia(settings),
        db.listAssets()
      );
      db.bulkSaveAssets(updated);
      return updated;
    } finally {
      await db.endBatchAsync();
      sendProgress({ active: false, title: '', detail: '', current: 100, total: 100, percent: 100 });
    }
  });

  ipcMain.handle(
    'assets:importFiles',
    async (
      _evt,
      opts: {
        mode: 'link' | 'copy';
        category?: Asset['category'];
        ministry?: Asset['ministry'];
        source?: Asset['source'];
        filePaths?: string[];
      }
    ) => {
      let chosen = opts.filePaths;
      if (!chosen || chosen.length === 0) {
        if (!mainWindow) return [];
        const res = await dialog.showOpenDialog(mainWindow, {
          title: 'Importar archivos multimedia',
          properties: ['openFile', 'multiSelections'],
          filters: [
            {
              name: 'Medios compatibles',
              extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'mp4', 'm4v', 'webm', 'mov', 'avi', 'mkv', 'wmv', 'mpeg', 'mpg', 'flv', 'mp3', 'm4a', 'wav', 'ogg', 'flac', 'pdf'],
            },
          ],
        });
        if (res.canceled || res.filePaths.length === 0) return [];
        chosen = res.filePaths;
      }

      const settings = db.getSettings();
      const existingAssets = db.listAssets();
      const created: Asset[] = [];
      const now = new Date().toISOString();
      const resolvePhys = (a: Asset) => {
        const r = resolveAssetPhysicalPath(a);
        return r.ok && r.filePath ? r.filePath : null;
      };

      for (const fp of chosen) {
        if (!isSupportedMediaExtension(fp)) continue;
        const check = validateExplicitFilePath(fp);
        if (!check.ok || !check.resolvedPath) continue;

        const ext = path.extname(check.resolvedPath);
        const det = detectMediaTypeFromExtension(ext);
        const stat = fs.statSync(check.resolvedPath);

        // Reuse existing identical file (by path or SHA-256) instead of creating duplicate copies!
        const { duplicate, contentHash } = findExistingDuplicateAsset(
          [...existingAssets, ...created],
          check.resolvedPath,
          resolvePhys,
          {
            category: opts.category,
            source: opts.source,
            mediaType: det.mediaType,
          }
        );
        if (duplicate) {
          const nextTags = Array.from(
            new Set([
              ...duplicate.tags,
              ...(opts.category === 'logos-clases' ? ['logo'] : []),
              ...(opts.category === 'fondos' || opts.source === 'background' ? ['fondo'] : []),
            ])
          );
          const reused = db.saveAsset({
            ...duplicate,
            contentHash: duplicate.contentHash || contentHash,
            tags: nextTags,
          });
          created.push(reused);
          continue;
        }

        const id = generateId('asset');

        let managedPath: string | undefined;
        let externalPath: string | undefined;

        if (opts.mode === 'copy') {
          fs.mkdirSync(settings.managedMediaRoot, { recursive: true });
          const dest = path.join(settings.managedMediaRoot, `${id}_${path.basename(check.resolvedPath)}`);
          fs.copyFileSync(check.resolvedPath, dest);
          managedPath = dest;
        } else {
          externalPath = check.resolvedPath;
        }

        const asset: Asset = {
          id,
          category:
            opts.category ??
            (det.mediaType === 'pdf' ? 'documentos' : det.mediaType === 'video' ? 'videos' : 'temas'),
          ministry: opts.ministry ?? 'general',
          displayName: path.basename(check.resolvedPath, ext),
          managedPath,
          externalPath,
          mimeType: det.mimeType,
          mediaType: det.mediaType,
          tags: [
            det.mediaType,
            opts.category ?? 'importado',
            ...(opts.category === 'logos-clases' ? ['logo'] : []),
            ...(opts.category === 'fondos' || opts.source === 'background' ? ['fondo'] : []),
          ],
          fileSize: stat.size,
          mtimeMs: stat.mtimeMs,
          contentHash,
          status: 'available',
          codecWarning: det.compatibilityNote,
          source: opts.source ?? 'imported',
          updatedAt: now,
        };
        db.saveAsset(asset);
        created.push(asset);
      }
      return created;
    }
  );

  ipcMain.handle('assets:update', (_evt, id: string, patch: Partial<Asset>) => {
    const existing = db.getAsset(id);
    if (!existing) throw new Error('Recurso no encontrado.');
    return db.saveAsset({ ...existing, ...patch, id: existing.id });
  });

  ipcMain.handle('assets:relink', async (_evt, id: string) => {
    const existing = db.getAsset(id);
    if (!existing || !mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: `Vincular archivo para: ${existing.displayName}`,
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const check = validateExplicitFilePath(res.filePaths[0]);
    if (!check.ok || !check.resolvedPath) throw new Error(check.error || 'Archivo inaccesible.');

    const ext = path.extname(check.resolvedPath);
    const det = detectMediaTypeFromExtension(ext);
    const stat = fs.statSync(check.resolvedPath);
    const settings = db.getSettings();

    let relativePath: string | undefined;
    let externalPath: string | undefined;
    if (settings.libraryRoot) {
      const rel = path.relative(path.resolve(settings.libraryRoot), check.resolvedPath);
      if (!rel.startsWith('..') && !path.isAbsolute(rel)) {
        relativePath = normalizeRelativePath(rel);
      } else {
        externalPath = check.resolvedPath;
      }
    } else {
      externalPath = check.resolvedPath;
    }

    return db.saveAsset({
      ...existing,
      relativePath,
      externalPath,
      managedPath: undefined,
      mediaType: det.mediaType,
      mimeType: det.mimeType,
      fileSize: stat.size,
      status: 'available',
      codecWarning: det.compatibilityNote,
      errorMessage: undefined,
    });
  });

  ipcMain.handle('assets:delete', (_evt, id: string) => db.deleteAsset(id));
  ipcMain.handle('assets:reveal', (_evt, id: string) => {
    const a = db.getAsset(id);
    if (!a) return;
    const r = resolveAssetPhysicalPath(a);
    if (r.ok && r.filePath) shell.showItemInFolder(r.filePath);
  });

  // ---- HIMNARIO & CANTOS JUVENILES (2 COLLECTIONS + DIAGNOSTICS + DIRECT FILE PICKER) ----
  const filterCrossCollectionLeaks = (
    collectionId: HymnalCollectionId,
    items: HymnalMediaItem[]
  ): HymnalMediaItem[] => {
    if (collectionId !== 'cantos-juveniles') return items;
    const settings = db.getSettings();
    const hymnalRootNorms = settings.hymnalRoots.map((r) => {
      try {
        return fs.realpathSync(path.resolve(r)).toLowerCase();
      } catch {
        return path.resolve(r).toLowerCase();
      }
    });
    const hymnalFullPaths = new Set(
      db
        .listHymnalItems('himnario')
        .map((it) => path.resolve(it.rootPath, it.relativePath).toLowerCase())
    );
    return items.filter((it) => {
      const full = path.resolve(it.rootPath, it.relativePath).toLowerCase();
      if (hymnalFullPaths.has(full)) return false;
      for (const hr of hymnalRootNorms) {
        if (full === hr || full.startsWith(hr + path.sep) || full.startsWith(`${hr}/`)) {
          return false;
        }
      }
      return true;
    });
  };

  ipcMain.handle('hymnal:list', (_evt, collectionId?: HymnalCollectionId) => {
    if (collectionId) {
      return filterCrossCollectionLeaks(collectionId, db.listHymnalItems(collectionId));
    }
    const hymnal = db.listHymnalItems('himnario');
    const cantos = filterCrossCollectionLeaks('cantos-juveniles', db.listHymnalItems('cantos-juveniles'));
    return [...hymnal, ...cantos];
  });

  const rescanCollectionAsync = async (
    collectionId: HymnalCollectionId,
    removedFolderPath?: string
  ) => {
    const label = collectionId === 'himnario' ? 'Himnario Adventista' : 'Cantos Juveniles';
    sendProgress({ active: true, title: `Escaneando ${label}`, detail: 'Iniciando lectura de archivos...', current: 5, total: 100, percent: 5 });
    await yieldTick();
    db.beginBatch();
    try {
      const settings = db.getSettings();
      const roots = collectionId === 'himnario' ? settings.hymnalRoots : settings.cantosRoots;
      const otherRoots = collectionId === 'himnario' ? settings.cantosRoots : settings.hymnalRoots;
      const { items, diagnostics } = await scanMultipleHymnalRootsAsync(
        collectionId,
        roots,
        (info) => {
          sendProgress({
            active: true,
            title: `Escaneando ${label}`,
            detail: `${info.found} encontrados · ${info.currentFile}`,
            current: Math.min(90, 10 + Math.floor(info.scanned / 10)),
            total: 100,
            percent: Math.min(90, 10 + Math.floor(info.scanned / 10)),
          });
        },
        otherRoots
      );
      const removedNorm = removedFolderPath
        ? (() => {
            try {
              return fs.realpathSync(path.resolve(removedFolderPath)).toLowerCase();
            } catch {
              return path.resolve(removedFolderPath).toLowerCase();
            }
          })()
        : null;
      const scannedFullKeys = new Set(
        items.map((it) => path.resolve(it.rootPath, it.relativePath).toLowerCase())
      );
      // Only preserve explicitly added direct files (never re-attach items from unlinked folders!)
      const existingDirect = db
        .listHymnalItems(collectionId)
        .filter((it) => {
          if (!it.isDirectFile) return false;
          const full = path.resolve(it.rootPath, it.relativePath).toLowerCase();
          if (scannedFullKeys.has(full)) return false;
          if (
            removedNorm &&
            (full === removedNorm || full.startsWith(removedNorm + path.sep))
          ) {
            return false;
          }
          return true;
        });
      const combined = filterCrossCollectionLeaks(
        collectionId,
        sortHymnalItemsNaturally([...items, ...existingDirect])
      );
      sendProgress({
        active: true,
        title: `Guardando ${label}`,
        detail: `Indexando ${combined.length} elementos en SQLite...`,
        current: 94,
        total: 100,
        percent: 94,
      });
      await yieldTick();
      db.saveHymnalItems(collectionId, combined);
      db.saveScanDiagnostics(diagnostics);
      return { collectionId, roots, items: combined, diagnostics };
    } finally {
      await db.endBatchAsync();
      sendProgress({ active: false, title: '', detail: '', current: 100, total: 100, percent: 100 });
    }
  };

  ipcMain.handle('hymnal:addFolder', async (_evt, collectionId: HymnalCollectionId, folderPath?: string) => {
    let target = folderPath;
    if (!target && mainWindow) {
      const res = await dialog.showOpenDialog(mainWindow, {
        title:
          collectionId === 'himnario'
            ? 'Agregar carpeta de Himnario Adventista (videos / audios)'
            : 'Agregar carpeta de Cantos Juveniles (videos / audios)',
        properties: ['openDirectory'],
      });
      if (res.canceled || res.filePaths.length === 0) {
        const s = db.getSettings();
        return {
          collectionId,
          roots: collectionId === 'himnario' ? s.hymnalRoots : s.cantosRoots,
          items: db.listHymnalItems(collectionId),
          diagnostics: db.getScanDiagnostics(),
        };
      }
      target = res.filePaths[0];
    }
    if (!target) throw new Error('Carpeta no seleccionada.');

    db.beginBatch();
    try {
      const settings = db.getSettings();
      if (collectionId === 'himnario') {
        db.updateSettings({ hymnalRoots: Array.from(new Set([...settings.hymnalRoots, target])) });
      } else {
        db.updateSettings({ cantosRoots: Array.from(new Set([...settings.cantosRoots, target])) });
      }
      return await rescanCollectionAsync(collectionId);
    } finally {
      await db.endBatchAsync();
    }
  });

  ipcMain.handle('hymnal:removeFolder', async (_evt, collectionId: HymnalCollectionId, folderPath: string) => {
    db.beginBatch();
    try {
      const settings = db.getSettings();
      if (collectionId === 'himnario') {
        db.updateSettings({
          hymnalRoots: settings.hymnalRoots.filter((r) => r !== folderPath),
        });
      } else {
        db.updateSettings({
          cantosRoots: settings.cantosRoots.filter((r) => r !== folderPath),
        });
      }
      return await rescanCollectionAsync(collectionId, folderPath);
    } finally {
      await db.endBatchAsync();
    }
  });

  ipcMain.handle('hymnal:rescan', (_evt, collectionId: HymnalCollectionId) =>
    rescanCollectionAsync(collectionId)
  );

  ipcMain.handle('hymnal:pickFiles', async (_evt, collectionId: HymnalCollectionId) => {
    if (!mainWindow) return db.listHymnalItems(collectionId);
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar archivos de himnos o cantos directamente',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'Videos y Audios',
          extensions: ['mp4', 'm4v', 'webm', 'mov', 'avi', 'mkv', 'wmv', 'mpeg', 'mpg', 'flv', 'mp3', 'm4a', 'wav', 'ogg', 'flac'],
        },
      ],
    });
    if (res.canceled || res.filePaths.length === 0) return db.listHymnalItems(collectionId);

    const existing = db.listHymnalItems(collectionId);
    const contentDedupe = new ContentDedupeIndex();
    for (const it of existing) {
      contentDedupe.registerExisting(path.resolve(it.rootPath, it.relativePath), it.fileSize);
    }
    const added: HymnalMediaItem[] = [];

    for (const fp of res.filePaths) {
      const check = validateExplicitFilePath(fp);
      if (!check.ok || !check.resolvedPath) continue;
      const stat = fs.statSync(check.resolvedPath);
      if (contentDedupe.checkAndRegister(check.resolvedPath, stat.size).isDuplicate) continue;

      const dir = path.dirname(check.resolvedPath);
      const fileName = path.basename(check.resolvedPath);
      const ext = path.extname(fileName).toLowerCase();
      const det = detectMediaTypeFromExtension(ext);
      const parsed = parseHymnFilename(path.basename(fileName, ext));

      added.push({
        id: `${collectionId}:${dir.toLowerCase()}::${fileName.toLowerCase()}`,
        collectionId,
        rootPath: dir,
        relativePath: fileName,
        fileName,
        extension: ext,
        number: parsed.number,
        numberLabel: parsed.numberLabel,
        title: parsed.title,
        mediaType: det.mediaType === 'audio' ? 'audio' : 'video',
        mimeType: det.mimeType,
        fileSize: stat.size,
        mtimeMs: stat.mtimeMs,
        playbackCompatible: det.playbackCompatible,
        compatibilityNote: det.compatibilityNote,
        isDirectFile: true,
      });
    }

    const merged = filterCrossCollectionLeaks(
      collectionId,
      sortHymnalItemsNaturally([...existing, ...added])
    );
    return db.saveHymnalItems(collectionId, merged);
  });

  ipcMain.handle(
    'hymnal:removeItem',
    (_evt, collectionId: HymnalCollectionId, itemId: string) => {
      const remaining = db.listHymnalItems(collectionId).filter((it) => it.id !== itemId);
      return db.saveHymnalItems(collectionId, remaining);
    }
  );

  ipcMain.handle('hymnal:diagnostics', () => db.getScanDiagnostics());

  // ---- PROGRAMS ----
  ipcMain.handle('programs:list', () => db.listPrograms());
  ipcMain.handle('programs:save', (_evt, program: Program) => {
    const saved = db.saveProgram(program);
    db.updateSettings({ lastOpenedProgramId: saved.id });
    return saved;
  });
  ipcMain.handle('programs:delete', (_evt, id: string) => db.deleteProgram(id));
  ipcMain.handle('programs:duplicate', (_evt, id: string) => {
    const src = db.getProgram(id);
    if (!src) throw new Error('Programa no encontrado.');
    const now = new Date().toISOString();
    return db.saveProgram({
      ...JSON.parse(JSON.stringify(src)),
      id: generateId('prog'),
      title: `${src.title} (copia)`,
      createdAt: now,
      updatedAt: now,
    });
  });
  ipcMain.handle('programs:exportJson', async (_evt, id: string) => {
    const prog = db.getProgram(id);
    if (!prog || !mainWindow) return null;
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Exportar programa JA Proyecciones',
      defaultPath: `${prog.title.replace(/[^\w\s-]/g, '_')}.japroyecciones.json`,
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return null;
    fs.writeFileSync(
      res.filePath,
      JSON.stringify({ format: 'ja-proyecciones-program', version: 1, program: prog, candidates: db.listCandidates(prog.id) }, null, 2),
      'utf-8'
    );
    return res.filePath;
  });
  ipcMain.handle('programs:importJson', async () => {
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Importar programa',
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const parsed = JSON.parse(fs.readFileSync(res.filePaths[0], 'utf-8')) as {
      program?: Program;
      candidates?: Candidate[];
    };
    if (!parsed.program || !Array.isArray(parsed.program.blocks)) throw new Error('Programa inválido.');
    const newId = generateId('prog');
    const now = new Date().toISOString();
    const saved = db.saveProgram({ ...parsed.program, id: newId, updatedAt: now });
    if (Array.isArray(parsed.candidates)) {
      db.bulkSaveCandidates(
        parsed.candidates.map((c) => ({ ...c, id: generateId('cand'), eventId: newId, updatedAt: now }))
      );
    }
    return saved;
  });

  // ---- PLAYLISTS ----
  ipcMain.handle('playlists:list', () => db.listPlaylists());
  ipcMain.handle('playlists:save', (_evt, playlist: Playlist) => {
    const cleanEntries = filterValidPlaylistEntries(playlist.entries, (id) => db.getAsset(id));
    return db.savePlaylist({ ...playlist, entries: cleanEntries });
  });
  ipcMain.handle('playlists:delete', (_evt, id: string) => db.deletePlaylist(id));

  ipcMain.handle(
    'playlists:playEntry',
    (_evt, opts: { playlistId: string; entryId: string; publishNow?: boolean }) => {
      const playlist = db.getPlaylist(opts.playlistId);
      if (!playlist) return router.setError('Lista no encontrada.');
      const entry = playlist.entries.find((e) => e.id === opts.entryId);
      if (!entry) return router.setError('Entrada no encontrada en la lista.');
      return executePlaylistEntry(playlist, entry, Boolean(opts.publishNow));
    }
  );

  ipcMain.handle('playlists:step', (_evt, opts: { playlistId: string; direction: 'next' | 'prev' }) => {
    const playlist = db.getPlaylist(opts.playlistId);
    if (!playlist) return router.setError('Lista no encontrada.');
    const step = resolvePlaylistStep({
      playlist,
      runtime: router.getState().playlistRuntime,
      direction: opts.direction,
      triggeredBy: 'manual',
    });
    if (!step.nextEntry) return router.getState();
    router.updatePlaylistRuntime({ playedIdsInShuffleRound: step.nextPlayedInRound });
    return executePlaylistEntry(playlist, step.nextEntry, false);
  });

  ipcMain.handle('playlists:stop', () => {
    const tok = router.getState().playlistRuntime.runToken + 1;
    router.updatePlaylistRuntime({
      playing: false,
      runToken: tok,
      lastStatusMessage: 'Cola detenida (Programa conservado).',
    });
    return router.controlSoloAudio({ action: 'stop' });
  });

  // ---- CANDIDATES ----
  ipcMain.handle('candidates:list', (_evt, eventId?: string) => db.listCandidates(eventId));
  ipcMain.handle('candidates:save', (_evt, c: Candidate) => db.saveCandidate(c));
  ipcMain.handle('candidates:bulkSave', (_evt, list: Candidate[]) => db.bulkSaveCandidates(list));
  ipcMain.handle('candidates:delete', (_evt, id: string) => db.deleteCandidate(id));
  ipcMain.handle('candidates:deleteForEvent', (_evt, eventId: string) =>
    db.deleteCandidatesForEvent(eventId)
  );
  ipcMain.handle('candidates:pickCsv', async () => {
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar CSV UTF-8 de aspirantes',
      properties: ['openFile'],
      filters: [{ name: 'CSV UTF-8', extensions: ['csv', 'txt'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return fs.readFileSync(res.filePaths[0], 'utf-8');
  });
  ipcMain.handle('candidates:matchPhotoFolder', async (_evt, candidateIds: string[]) => {
    if (!mainWindow) return [];
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar carpeta de fotos de aspirantes',
      properties: ['openDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) return [];
    const folder = res.filePaths[0];
    const files = fs.readdirSync(folder).filter((f) => /\.(png|jpg|jpeg|webp)$/i.test(f));
    const cands = db.listCandidates().filter((c) => candidateIds.includes(c.id));
    const matches: { candidateId: string; candidateName: string; matchedFilePath: string; fileName: string }[] = [];
    for (const c of cands) {
      const norm = normalizeSearchText(c.fullName);
      const toks = norm.split(/\s+/).filter((t) => t.length >= 2);
      const found = files.find((f) => {
        const b = normalizeSearchText(path.basename(f, path.extname(f)));
        return b === norm || (toks.length >= 2 && toks.every((t) => b.includes(t)));
      });
      if (found) {
        matches.push({
          candidateId: c.id,
          candidateName: c.fullName,
          matchedFilePath: path.join(folder, found),
          fileName: found,
        });
      }
    }
    return matches;
  });
  ipcMain.handle('candidates:assignPhoto', (_evt, candidateId: string, filePath: string, copyManaged: boolean) => {
    const cand = db.listCandidates().find((c) => c.id === candidateId);
    if (!cand) throw new Error('Aspirante no encontrado.');
    const check = validateExplicitFilePath(filePath);
    if (!check.ok || !check.resolvedPath) throw new Error(check.error || 'Foto no accesible.');
    const ext = path.extname(check.resolvedPath);
    const det = detectMediaTypeFromExtension(ext);
    const assetId = generateId('photo');
    const settings = db.getSettings();
    let managedPath: string | undefined;
    let externalPath: string | undefined;
    if (copyManaged) {
      const dir = path.join(settings.managedMediaRoot, 'aspirantes');
      fs.mkdirSync(dir, { recursive: true });
      const dest = path.join(dir, `${assetId}${ext}`);
      fs.copyFileSync(check.resolvedPath, dest);
      managedPath = dest;
    } else {
      externalPath = check.resolvedPath;
    }
    db.saveAsset({
      id: assetId,
      category: 'aspirantes',
      ministry: cand.ministry,
      displayName: `Foto — ${cand.fullName}`,
      managedPath,
      externalPath,
      mimeType: det.mimeType,
      mediaType: 'image',
      tags: ['aspirante', 'foto'],
      fileSize: fs.statSync(check.resolvedPath).size,
      status: 'available',
      source: 'candidate-photo',
      updatedAt: new Date().toISOString(),
    });
    return db.saveCandidate({ ...cand, photoAssetId: assetId });
  });

  // ---- SLIDES, BIBLE STYLES & SONGS ----
  ipcMain.handle('slides:list', () => db.listSlides());
  ipcMain.handle('slides:save', (_evt, slide: Slide) => db.saveSlide(slide));
  ipcMain.handle('slides:delete', (_evt, id: string) => db.deleteSlide(id));

  // Direct IPC binary reader for authorized PDFs (ja-media://asset/... or ja-media://manual/...)
  // Guarantees pdfjs-dist never hits status (0) / CORS issues in packaged file:// builds!
  ipcMain.handle('assets:readPdfBytes', (_evt, mediaUrl: string) => {
    try {
      const parsed = new URL(mediaUrl);
      if (parsed.protocol !== 'ja-media:') return null;
      if (parsed.hostname === 'freeze') {
        const outId = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
        const buf = freezeSnapshots.get(outId);
        if (!buf) return new Response('Captura congelada no encontrada', { status: 404 });
        return new Response(new Uint8Array(buf), {
          status: 200,
          headers: {
            'Content-Type': 'image/jpeg',
            'Cache-Control': 'no-store',
          },
        });
      }

      if (parsed.hostname === 'manual') {
        const pdfPath = getManualPdfPath();
        if (!pdfPath || !fs.existsSync(pdfPath)) return null;
        return new Uint8Array(fs.readFileSync(pdfPath));
      }
      if (parsed.hostname === 'asset') {
        const assetId = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
        const asset = db.getAsset(assetId);
        if (!asset) return null;
        const resolved = resolveAssetPhysicalPath(asset);
        if (!resolved.ok || !resolved.filePath) return null;
        return new Uint8Array(fs.readFileSync(resolved.filePath));
      }
      return null;
    } catch {
      return null;
    }
  });

  // ---- POWERPOINT (.pptx / .ppt / .ppsx / .odp) OFFLINE IMPORTER ----
  ipcMain.handle('presentations:importPowerPoint', async (_evt, filePath?: string) => {
    let targetPath = filePath;
    if (!targetPath) {
      if (!mainWindow) return { canceled: true };
      const res = await dialog.showOpenDialog(mainWindow, {
        title: 'Importar presentación PowerPoint (.pptx / .ppt / .ppsx / .odp)',
        properties: ['openFile'],
        filters: [
          {
            name: 'Presentaciones PowerPoint',
            extensions: ['pptx', 'ppt', 'ppsx', 'odp'],
          },
        ],
      });
      if (res.canceled || res.filePaths.length === 0) return { canceled: true };
      targetPath = res.filePaths[0];
    }

    const check = validateExplicitFilePath(targetPath);
    if (!check.ok || !check.resolvedPath) {
      return { error: check.error || 'Archivo de PowerPoint inaccesible.' };
    }

    const fileName = path.basename(check.resolvedPath);
    sendProgress({
      active: true,
      title: 'Importando PowerPoint',
      detail: `Preparando «${fileName}»...`,
      current: 10,
      total: 100,
      percent: 10,
    });
    await yieldTick();

    try {
      const settings = db.getSettings();
      const result = await importPowerPointPresentation({
        filePath: check.resolvedPath,
        managedMediaRoot: settings.managedMediaRoot,
        existingAssets: db.listAssets(),
        onProgress: (detail, percent) => {
          sendProgress({
            active: true,
            title: 'Importando PowerPoint',
            detail,
            current: percent,
            total: 100,
            percent,
          });
        },
      });

      db.beginBatch();
      try {
        if (result.pdfAsset) {
          db.saveAsset(result.pdfAsset);
        }
        if (result.embeddedAssets && result.embeddedAssets.length > 0) {
          for (const imgAsset of result.embeddedAssets) {
            db.saveAsset(imgAsset);
          }
        }
        if (result.slides && result.slides.length > 0) {
          for (const sl of result.slides) {
            db.saveSlide(sl);
          }
        }
      } finally {
        await db.endBatchAsync();
      }

      return {
        mode: result.mode,
        engine: result.engine,
        pdfAsset: result.pdfAsset,
        slides: result.slides,
        slideCount: result.slideCount,
        note: result.note,
      };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'No se pudo importar la presentación PowerPoint.',
      };
    } finally {
      sendProgress({ active: false, title: '', detail: '', current: 100, total: 100, percent: 100 });
    }
  });
  ipcMain.handle('bibleStyles:list', () => db.listBibleStyles());
  ipcMain.handle('bibleStyles:save', (_evt, st: BibleStyleConfig) => db.saveBibleStyle(st));
  ipcMain.handle('bibleStyles:delete', (_evt, id: string) => db.deleteBibleStyle(id));
  ipcMain.handle('customTemplates:list', () => db.listCustomTemplates());
  ipcMain.handle('customTemplates:save', (_evt, tpl: ManualTextSlideData) =>
    db.saveCustomTemplate(tpl)
  );
  ipcMain.handle('customTemplates:delete', (_evt, id: string) => db.deleteCustomTemplate(id));
  ipcMain.handle('songs:list', () => db.listSongs());
  ipcMain.handle('songs:save', (_evt, sg: Song) => db.saveSong(sg));
  ipcMain.handle('songs:delete', (_evt, id: string) => db.deleteSong(id));

  // ---- BIBLE ----
  ipcMain.handle('bible:listVersions', () => db.listBibleVersions());
  ipcMain.handle('bible:importFile', async () => {
    const parent = getDialogParentWindow();
    if (!parent) return null;
    const res = await dialog.showOpenDialog(parent, {
      title: 'Importar Biblias locales autorizadas (JSON / FSB / CSV — puedes elegir varias)',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Biblia local', extensions: ['fsb', 'json', 'csv'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return null;

    let lastImported: BibleVersion | null = null;
    const errors: string[] = [];
    const totalFiles = res.filePaths.length;

    db.beginBatch();
    try {
      for (let i = 0; i < totalFiles; i++) {
        const filePath = res.filePaths[i];
        const fname = path.basename(filePath);
        sendProgress({
          active: true,
          title: `Importando Biblias (${i + 1}/${totalFiles})`,
          detail: `Leyendo e indexando ${fname}...`,
          current: i,
          total: totalFiles,
          percent: Math.round((i / totalFiles) * 90),
        });
        await yieldTick();
        try {
          const raw = await fs.promises.readFile(filePath, 'utf-8');
          await yieldTick();
          const { version, verses } = parseBibleContent(raw, fname);
          if (verses.length === 0) {
            errors.push(`${fname}: sin versículos válidos`);
            continue;
          }
          lastImported = db.importBibleVersion(version, verses);
        } catch (err) {
          errors.push(`${fname}: ${err instanceof Error ? err.message : 'formato inválido'}`);
        }
      }

      if (!lastImported) {
        throw new Error(
          `No se pudo importar ninguna Biblia (${errors.join(' | ')}). Las versiones existentes no fueron modificadas.`
        );
      }

      sendProgress({
        active: true,
        title: 'Guardando Biblias en disco',
        detail: 'Escribiendo base de datos SQLite (puede tardar unos segundos en USB)...',
        current: totalFiles,
        total: totalFiles,
        percent: 95,
      });
      await yieldTick();
      broadcastDataChanged('bible');
      return lastImported;
    } finally {
      await db.endBatchAsync();
      sendProgress({ active: false, title: '', detail: '', current: 100, total: 100, percent: 100 });
    }
  });
  ipcMain.handle('bible:deleteVersion', (_evt, id: string) => {
    db.deleteBibleVersion(id);
    broadcastDataChanged('bible');
  });
  ipcMain.handle('bible:search', (_evt, opts: { versionId: string; query: string; limit?: number }) =>
    db.searchBibleVerses(opts.versionId, opts.query, opts.limit)
  );
  ipcMain.handle('bible:books', (_evt, versionId: string) => db.getBibleBooks(versionId));
  ipcMain.handle('bible:chapters', (_evt, versionId: string, book: string) =>
    db.getBibleChapters(versionId, book)
  );
  ipcMain.handle('bible:chapter', (_evt, versionId: string, book: string, chapter: number) =>
    db.getBibleChapter(versionId, book, chapter)
  );

  // ---- MULTI-OUTPUT ROUTER & LIVE STATE ----
  ipcMain.handle('live:getState', () => router.getState());
  ipcMain.handle('live:setSelection', (_evt, patch) => router.setSelection(patch));
  ipcMain.handle('live:setPreview', (_evt, scene: ScenePayload | null) =>
    router.setPreviewScene(scene)
  );
  ipcMain.handle('live:inspectOutput', (_evt, outputId: string) => router.inspectOutput(outputId));
  ipcMain.handle('live:setTargets', (_evt, targetIds: string[]) =>
    router.setSelectedTargetOutputs(targetIds)
  );
  ipcMain.handle('live:publish', (_evt, opts) => router.publishToOutputs(opts));
  ipcMain.handle('live:transfer', (_evt, src: string, dst: string) =>
    router.transferOutputContent(src, dst)
  );

  ipcMain.handle('outputs:open', (_evt, outputId: string) => openOutputWindow(outputId));
  ipcMain.handle('outputs:close', (_evt, outputId: string) => closeOutputWindow(outputId));
  ipcMain.handle('outputs:openAll', () => {
    for (const out of router.getState().outputs) {
      if (out.role !== 'operator' && out.connected) {
        openOutputWindow(out.id);
      }
    }
    return router.getState();
  });
  ipcMain.handle('outputs:closeAll', () => {
    for (const id of Array.from(outputWindows.keys())) closeOutputWindow(id);
    return router.getState();
  });
  ipcMain.handle('outputs:identify', () => {
    for (const out of router.getState().outputs) {
      if (out.visible) router.setOutputAction(out.id, { type: 'set-identify', active: true });
    }
    setTimeout(() => {
      for (const out of router.getState().outputs) {
        if (out.identifyOverlay) router.setOutputAction(out.id, { type: 'set-identify', active: false });
      }
    }, 3000);
    return router.getState();
  });
  ipcMain.handle('outputs:action', async (_evt, outputId: string, action) => {
    if (action?.type === 'toggle-freeze') {
      const currentState = router.getState();
      const target = currentState.outputs.find((o) => o.id === outputId);
      const willFreeze =
        action.force !== undefined ? Boolean(action.force) : !Boolean(target?.isFrozen);
      if (willFreeze && target && !(currentState.outputsLocked && !target.isLocalProgram)) {
        const frozenSnapshotUrl = await captureOutputWindowFrame(outputId);
        return router.setOutputAction(outputId, { ...action, frozenSnapshotUrl });
      }
    }
    return router.setOutputAction(outputId, action);
  });

  ipcMain.handle('remote:getStatus', async () => {
    if (!remoteServer) {
      return {
        running: false,
        port: 43120,
        pinEnabled: true,
        pin: '2026',
        urls: [],
        primaryUrl: null,
        qrSvg: null,
        connectedClients: 0,
        clients: [],
        lastError: null,
      } satisfies RemoteControlStatus;
    }
    return remoteServer.getStatus();
  });

  ipcMain.handle(
    'remote:updateConfig',
    async (
      _evt,
      patch: {
        enabled?: boolean;
        port?: number;
        pinEnabled?: boolean;
        pin?: string;
        regeneratePin?: boolean;
      }
    ) => {
      if (!remoteServer) {
        throw new Error('Servidor de Control Remoto no inicializado.');
      }
      const st = await remoteServer.updateConfig(patch);
      broadcastDataChanged('settings');
      return st;
    }
  );

  ipcMain.handle('remote:openInBrowser', async () => {
    if (!remoteServer) return false;
    const st = await remoteServer.getStatus();
    if (!st.running || !st.primaryUrl) return false;
    await shell.openExternal(st.primaryUrl);
    return true;
  });
  ipcMain.handle(
    'outputs:stepPresentation',
    (_evt, opts: { outputId?: string; direction: 'next' | 'prev' | 'first' | 'last' }) =>
      router.stepLivePdfPage(opts?.outputId, opts?.direction ?? 'next')
  );
  ipcMain.handle('outputs:sessionCmd', (_evt, outputId: string, cmd) =>
    router.controlOutputSession(outputId, cmd)
  );
  ipcMain.on('outputs:progress', (_evt, outputId: string, data) => {
    const res = router.reportOutputSessionProgress(outputId, data);
    if (res.endedSessionId) {
      handleOutputMediaEof(outputId, res.endedSessionId);
    }
  });
  ipcMain.handle('live:toggleRehearsal', (_evt, force?: boolean) =>
    router.toggleRehearsalMode(force)
  );
  ipcMain.handle('live:toggleOutputsLock', (_evt, force?: boolean) =>
    router.toggleOutputsLock(force)
  );
  ipcMain.handle(
    'live:applyBibleStyleToOutput',
    (_evt, opts: { outputId: string; reference: string; style: BibleStyleConfig }) =>
      router.applyBibleStyleToOutput(opts.outputId, opts.reference, opts.style)
  );
  ipcMain.handle('live:setTransitionMs', (_evt, ms: number) => router.setTransitionMs(ms));

  // ---- WINDOW/SCREEN CAPTURE (CAP-01, CAP-02) ----
  ipcMain.handle('capture:listSources', async () => {
    const sources = await desktopCapturer.getSources({
      types: ['window', 'screen'],
      thumbnailSize: { width: 320, height: 180 },
      fetchWindowIcons: false,
    });
    return sources.map((s) => {
      const lower = s.name.toLowerCase();
      const isSelfWindow =
        lower.includes('ja proyecciones') || lower.includes('salida pública');
      return {
        id: s.id,
        name: s.name,
        kind: s.id.startsWith('screen:') ? ('screen' as const) : ('window' as const),
        thumbnailDataUrl: s.thumbnail.toDataURL(),
        isSelfWindow,
      };
    });
  });

  // ---- DIRECT BACKGROUND IMAGE PICKER (BIB-05 — reuses existing image without duplicating) ----
  ipcMain.handle('assets:pickBackgroundImage', async () => {
    const parent = getDialogParentWindow();
    if (!parent) return null;
    const res = await dialog.showOpenDialog(parent, {
      title: 'Elegir imagen o video de fondo (PNG / JPG / WebP / MP4 / WebM / AVI)',
      properties: ['openFile'],
      filters: [
        {
          name: 'Imágenes y videos de fondo',
          extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'mp4', 'm4v', 'webm', 'mov', 'avi', 'mkv'],
        },
      ],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const filePath = res.filePaths[0];
    const check = validateExplicitFilePath(filePath);
    if (!check.ok || !check.resolvedPath) return null;

    const ext = path.extname(check.resolvedPath);
    const det = detectMediaTypeFromExtension(ext);
    const targetMediaType: Asset['mediaType'] = det.mediaType === 'video' ? 'video' : 'image';

    const existingAssets = db.listAssets();
    const { duplicate, contentHash } = findExistingDuplicateAsset(
      existingAssets,
      check.resolvedPath,
      (a) => {
        const r = resolveAssetPhysicalPath(a);
        return r.ok && r.filePath ? r.filePath : null;
      },
      { category: 'fondos', source: 'background', mediaType: targetMediaType }
    );
    if (duplicate) {
      const nextTags = Array.from(new Set([...duplicate.tags, 'fondo']));
      return db.saveAsset({
        ...duplicate,
        contentHash: duplicate.contentHash || contentHash,
        tags: nextTags,
      });
    }

    const stat = fs.statSync(check.resolvedPath);
    const asset: Asset = {
      id: generateId('bg'),
      category: 'fondos',
      ministry: 'general',
      displayName: path.basename(check.resolvedPath, ext),
      externalPath: check.resolvedPath,
      mimeType: det.mimeType,
      mediaType: targetMediaType,
      tags: ['fondo', targetMediaType],
      fileSize: stat.size,
      mtimeMs: stat.mtimeMs,
      contentHash,
      status: 'available',
      source: 'background',
      updatedAt: new Date().toISOString(),
    };
    return db.saveAsset(asset);
  });

  // ---- GLOBAL SOLO AUDIO ----
  ipcMain.handle('audio:soloCmd', (_evt, cmd) => router.controlSoloAudio(cmd));
  ipcMain.on('audio:soloProgress', (_evt, data) => router.reportSoloAudioProgress(data));
  ipcMain.handle('audio:stopAll', () => router.stopAllAudio());

  // ---- BACKUPS ----
  ipcMain.handle('backup:export', async () => {
    const parent = getDialogParentWindow();
    if (!parent) return null;
    const res = await dialog.showSaveDialog(parent, {
      title: 'Exportar respaldo completo — JA Proyecciones Lab',
      defaultPath: `JA-Proyecciones-Lab-Respaldo-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return null;
    const data = db.exportJsonBackup();
    const json = JSON.stringify(data, null, 2);
    fs.writeFileSync(res.filePath, json, 'utf-8');
    return {
      filePath: res.filePath,
      sizeBytes: Buffer.byteLength(json, 'utf-8'),
      exportedAt: data.exportedAt,
    };
  });
  ipcMain.handle('backup:restore', async () => {
    const parent = getDialogParentWindow();
    if (!parent) return { ok: false, message: 'Ventana no disponible.' };
    const res = await dialog.showOpenDialog(parent, {
      title: 'Restaurar respaldo — JA Proyecciones Lab',
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (res.canceled || res.filePaths.length === 0) {
      return { ok: false, message: 'Restauración cancelada.' };
    }
    try {
      const result = db.restoreJsonBackup(JSON.parse(fs.readFileSync(res.filePaths[0], 'utf-8')));
      if (result.ok) broadcastDataChanged('backup-restore');
      return result;
    } catch (err) {
      return { ok: false, message: `Archivo inválido: ${(err as Error).message}` };
    }
  });
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  // 1. Show Adobe / FreeShow-style JA Splash Window immediately (<100ms, crucial on USB!)
  const splash = createSplashWindow({
    version: app.getVersion() || '1.32.1',
    isPortable: portableLayout.isPortable,
    iconPath: getEffectiveAppIconPath(),
  });
  splash.setProgress(18, 'Inicializando entorno y carpetas locales...');

  const userData = app.getPath('userData');
  db = new JaProyeccionesDatabase({
    dbFilePath: path.join(userData, 'ja-proyecciones-lab.sqlite'),
    managedMediaRoot: path.join(userData, 'managed-media'),
    wasmBinaryPath: getWasmPath(),
  });
  splash.setProgress(42, 'Cargando base de datos local SQLite...');
  await db.initialize();

  const settings = db.getSettings();
  splash.setProgress(64, 'Detectando pantallas y salidas de proyección...');

  const initLogoAsset = settings.defaultLogoAssetId
    ? db.getAsset(settings.defaultLogoAssetId)
    : null;
  const initIdleAsset = settings.defaultIdleBackgroundAssetId
    ? db.getAsset(settings.defaultIdleBackgroundAssetId)
    : null;

  router = new OutputRouter({
    displays: getAllDisplayInfos(),
    preferredPrincipalDisplayId: settings.preferredPrincipalDisplayId,
    transitionMs: settings.transitionMs,
    masterVolume: settings.masterVolume,
    soloAudioVolume: settings.soloAudioVolume,
    bgmDuckPolicy: settings.bgmDuckPolicy,
    defaultLogoAssetId: settings.defaultLogoAssetId,
    defaultLogoMediaType: initLogoAsset?.mediaType === 'video' ? 'video' : 'image',
    defaultIdleBackgroundAssetId: settings.defaultIdleBackgroundAssetId ?? null,
    defaultIdleBackgroundMediaType:
      settings.defaultIdleBackgroundAssetId
        ? initIdleAsset?.mediaType === 'video'
          ? 'video'
          : 'image'
        : null,
    hymnEndBehavior: settings.hymnEndBehavior,
  });

  if (settings.lastOpenedProgramId && db.getProgram(settings.lastOpenedProgramId)) {
    router.setSelection({ activeProgramId: settings.lastOpenedProgramId });
  }

  router.subscribe(() => broadcastLiveState());

  remoteServer = new RemoteControlServer({
    db,
    router,
    appVersion: app.getVersion() || '1.32.1',
    getIconPngPath: () => getEffectiveAppIconPath() ?? null,
    captureOutputFrame: captureOutputWindowFrame,
    captureLiveFrameDataUrl: captureOutputFrameAsDataUrl,
    onStatusChanged: (st) => broadcastRemoteStatus(st),
  });
  if (settings.remoteControlEnabled) {
    void remoteServer.start();
  }

  // Fix YouTube Error 153 in Electron file:// windows by sending a valid app Referer header
  session.defaultSession.webRequest.onBeforeSendHeaders(
    {
      urls: [
        'https://*.youtube.com/*',
        'https://*.youtube-nocookie.com/*',
        'https://*.googlevideo.com/*',
      ],
    },
    (details, callback) => {
      const existingReferer = details.requestHeaders['Referer'] || details.requestHeaders['referer'];
      if (!existingReferer || existingReferer.startsWith('file://')) {
        details.requestHeaders['Referer'] = 'https://japroyecciones.lab/';
      }
      callback({ requestHeaders: details.requestHeaders });
    }
  );

  // Pre-warm TLS connections to YouTube so embeds load faster on cold startup & slower PCs
  try {
    session.defaultSession.preconnect({ url: 'https://www.youtube-nocookie.com', numSockets: 2 });
    session.defaultSession.preconnect({ url: 'https://i.ytimg.com', numSockets: 2 });
  } catch {
    // ignore if offline
  }

  registerMediaProtocol();
  registerIpcHandlers();
  registerDisplayListeners();

  splash.setProgress(84, 'Preparando consola JA y módulos...');
  createMainWindow();

  let revealed = false;
  const revealMain = () => {
    if (revealed) return;
    revealed = true;
    splash.setProgress(100, '¡Consola JA lista!');
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show();
        mainWindow.focus();
      }
      splash.closeSmoothly();
    }, 280);
  };

  // Reveal main window cleanly once rendered (plus 6s fallback safety timer)
  const safetyRevealTimer = setTimeout(revealMain, 6000);
  if (mainWindow) {
    mainWindow.once('ready-to-show', () => {
      splash.setProgress(96, 'Finalizando interfaz...');
    });
    mainWindow.webContents.once('did-finish-load', () => {
      clearTimeout(safetyRevealTimer);
      revealMain();
      // Run portable folder sync asynchronously AFTER window is visible (never freezes USB startup!)
      void syncPortableFoldersAsync(portableLayout, db, (p) => sendProgress(p)).catch(() => {
        sendProgress({ active: false, title: '', detail: '', current: 0, total: 0, percent: null });
      });
    });
  }

  // Keep reference to LOCAL_REHEARSAL_OUTPUT_ID clean
  void LOCAL_REHEARSAL_OUTPUT_ID;
});

app.on('before-quit', () => {
  isAppQuitting = true;
  if (remoteServer) {
    void remoteServer.stop();
  }
  for (const [id, win] of Array.from(outputWindows.entries())) {
    forceDestroyOutputIds.add(id);
    if (!win.isDestroyed()) win.destroy();
  }
  outputWindows.clear();
  try {
    db?.markCleanShutdown();
  } catch {
    // ignore
  }
});

app.on('activate', () => {
  isAppQuitting = false;
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  } else if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
