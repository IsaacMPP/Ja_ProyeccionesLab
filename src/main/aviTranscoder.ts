// =============================================================================
// JA PROYECCIONES LAB — Native Bundled Video Compatibility Engine (.avi, .mkv, .wmv, .mpg)
// Uses bundled ffmpeg-static (zero external install required) to:
// 1) Serve instant cached JPEG poster frames (`?poster=1`) for thumbnail grids (~50ms)
// 2) Transparently convert AVI/MKV/WMV/MPEG into faststart H.264/AAC MP4 cached by
//    (realPath, size, mtimeMs) so playback & seeking work 100% natively in Electron!
// =============================================================================

import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const TRANSCODABLE_VIDEO_EXTS = new Set([
  '.avi',
  '.mkv',
  '.wmv',
  '.mpeg',
  '.mpg',
  '.flv',
  '.vob',
]);

export function needsVideoTranscode(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return TRANSCODABLE_VIDEO_EXTS.has(ext);
}

/**
 * Resolves the bundled static FFmpeg binary across dev, Windows portable/NSIS, and macOS .app.
 */
export function resolveBundledFfmpegPath(): string | null {
  const exeName = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const resourcesPath = (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath;

  const candidates: string[] = [];
  if (resourcesPath) {
    candidates.push(path.join(resourcesPath, 'ffmpeg', exeName));
    candidates.push(
      path.join(resourcesPath, 'app.asar.unpacked', 'node_modules', 'ffmpeg-static', exeName)
    );
  }
  candidates.push(path.resolve('node_modules', 'ffmpeg-static', exeName));
  candidates.push(path.join(__dirname, '..', 'node_modules', 'ffmpeg-static', exeName));

  for (const c of candidates) {
    try {
      if (fs.existsSync(c) && fs.statSync(c).isFile()) {
        return c;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

function buildFileCacheKey(filePath: string): string {
  const resolved = path.resolve(filePath);
  const stat = fs.statSync(resolved);
  return crypto
    .createHash('sha1')
    .update(`${resolved.toLowerCase()}|${stat.size}|${Math.round(stat.mtimeMs)}`)
    .digest('hex')
    .slice(0, 20);
}

function runFfmpeg(
  ffmpegPath: string,
  args: string[],
  timeoutMs: number
): Promise<{ ok: boolean; stderr: string }> {
  return new Promise((resolve) => {
    execFile(
      ffmpegPath,
      args,
      { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024, windowsHide: true },
      (err, _stdout, stderr) => {
        resolve({
          ok: !err,
          stderr: String(stderr ?? (err ? err.message : '')),
        });
      }
    );
  });
}

const inFlightVideos = new Map<string, Promise<string>>();
const inFlightThumbs = new Map<string, Promise<string | null>>();

// Bounded thumbnail & transcode queues so large AVI folders never saturate CPU/RAM
let activeThumbWorkers = 0;
const MAX_THUMB_WORKERS = 3;
const thumbQueue: Array<() => void> = [];

let activeTranscodeWorkers = 0;
const MAX_TRANSCODE_WORKERS = 2;
const transcodeQueue: Array<() => void> = [];
const MAX_COMPAT_CACHE_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB cap for church USB safety
const MAX_THUMB_CACHE_BYTES = 150 * 1024 * 1024; // 150 MB cap (~10,000 JPEG posters)
let generatedThumbsSincePrune = 0;

function runWithTranscodeSlot<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      activeTranscodeWorkers++;
      task()
        .then(resolve, reject)
        .finally(() => {
          activeTranscodeWorkers--;
          const next = transcodeQueue.shift();
          if (next) next();
        });
    };
    if (activeTranscodeWorkers < MAX_TRANSCODE_WORKERS) start();
    else transcodeQueue.push(start);
  });
}

function pruneVideoCompatCache(cacheDir: string, protectFile?: string): void {
  try {
    if (!fs.existsSync(cacheDir)) return;
    const entries = fs
      .readdirSync(cacheDir)
      .filter((name) => name.endsWith('.mp4') && !name.endsWith('.tmp.mp4'))
      .map((name) => {
        const full = path.join(cacheDir, name);
        const st = fs.statSync(full);
        return { full, size: st.size, atimeMs: st.atimeMs || st.mtimeMs };
      })
      .sort((a, b) => a.atimeMs - b.atimeMs); // oldest accessed first

    let total = entries.reduce((sum, e) => sum + e.size, 0);
    for (const item of entries) {
      if (total <= MAX_COMPAT_CACHE_BYTES) break;
      if (protectFile && path.resolve(item.full) === path.resolve(protectFile)) continue;
      try {
        fs.unlinkSync(item.full);
        total -= item.size;
      } catch {
        // file may be open by active playback; skip safely
      }
    }
  } catch {
    // non-fatal cache housekeeping
  }
}

function pruneThumbCache(thumbsDir: string, protectFile?: string): void {
  try {
    if (!fs.existsSync(thumbsDir)) return;
    const entries = fs
      .readdirSync(thumbsDir)
      .filter((name) => name.endsWith('.jpg') && !name.endsWith('.tmp.jpg'))
      .map((name) => {
        const full = path.join(thumbsDir, name);
        const st = fs.statSync(full);
        return { full, size: st.size, atimeMs: st.atimeMs || st.mtimeMs };
      })
      .sort((a, b) => a.atimeMs - b.atimeMs);

    let total = entries.reduce((sum, e) => sum + e.size, 0);
    for (const item of entries) {
      if (total <= MAX_THUMB_CACHE_BYTES) break;
      if (protectFile && path.resolve(item.full) === path.resolve(protectFile)) continue;
      try {
        fs.unlinkSync(item.full);
        total -= item.size;
      } catch {
        // skip busy thumb
      }
    }
  } catch {
    // non-fatal cache housekeeping
  }
}

function runWithThumbSlot<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      activeThumbWorkers++;
      task()
        .then(resolve, reject)
        .finally(() => {
          activeThumbWorkers--;
          const next = thumbQueue.shift();
          if (next) next();
        });
    };
    if (activeThumbWorkers < MAX_THUMB_WORKERS) start();
    else thumbQueue.push(start);
  });
}

/**
 * Extracts and caches a fast 480px JPEG poster frame for AVI/MKV/WMV video cards (~50ms).
 */
export async function getCachedVideoPosterPath(
  sourceFilePath: string,
  cacheRootDir: string
): Promise<string | null> {
  const ffmpeg = resolveBundledFfmpegPath();
  if (!ffmpeg) return null;

  let key: string;
  try {
    key = buildFileCacheKey(sourceFilePath);
  } catch {
    return null;
  }

  const thumbsDir = path.join(cacheRootDir, 'video-compat-cache', 'thumbs');
  const outPath = path.join(thumbsDir, `${key}.jpg`);
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 200) {
    return outPath;
  }

  const existing = inFlightThumbs.get(key);
  if (existing) return existing;

  const job = runWithThumbSlot(async () => {
    try {
      fs.mkdirSync(thumbsDir, { recursive: true });
      const tmpPath = `${outPath}.tmp.jpg`;
      // Try seeking 1.5s in (avoids pure black opening frame), fallback to 0s for very short clips
      let res = await runFfmpeg(
        ffmpeg,
        [
          '-y',
          '-hide_banner',
          '-loglevel',
          'error',
          '-ss',
          '00:00:01.5',
          '-i',
          sourceFilePath,
          '-vframes',
          '1',
          '-vf',
          'scale=480:-2',
          '-q:v',
          '4',
          tmpPath,
        ],
        20_000
      );
      if (!res.ok || !fs.existsSync(tmpPath) || fs.statSync(tmpPath).size < 200) {
        res = await runFfmpeg(
          ffmpeg,
          [
            '-y',
            '-hide_banner',
            '-loglevel',
            'error',
            '-i',
            sourceFilePath,
            '-vframes',
            '1',
            '-vf',
            'scale=480:-2',
            '-q:v',
            '4',
            tmpPath,
          ],
          20_000
        );
      }
      if (res.ok && fs.existsSync(tmpPath) && fs.statSync(tmpPath).size > 200) {
        fs.renameSync(tmpPath, outPath);
        generatedThumbsSincePrune++;
        if (generatedThumbsSincePrune >= 50) {
          generatedThumbsSincePrune = 0;
          pruneThumbCache(thumbsDir, outPath);
        }
        return outPath;
      }
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // ignore
      }
      return null;
    } finally {
      inFlightThumbs.delete(key);
    }
  });

  inFlightThumbs.set(key, job);
  return job;
}

/**
 * Ensures an AVI/MKV/WMV/MPEG video has a Chromium-ready faststart H.264+AAC MP4 copy in local cache.
 * Deduplicates concurrent requests (e.g., Preview + Program + Range probes) so FFmpeg runs once.
 */
export async function ensureCompatibleMp4Path(opts: {
  sourceFilePath: string;
  cacheRootDir: string;
  onStatus?: (active: boolean, detail: string) => void;
}): Promise<string> {
  const { sourceFilePath, cacheRootDir, onStatus } = opts;
  if (!needsVideoTranscode(sourceFilePath)) {
    return sourceFilePath;
  }

  const ffmpeg = resolveBundledFfmpegPath();
  if (!ffmpeg) {
    throw new Error(
      'Motor interno FFmpeg no disponible para decodificar este video AVI.'
    );
  }

  const key = buildFileCacheKey(sourceFilePath);
  const cacheDir = path.join(cacheRootDir, 'video-compat-cache');
  const outPath = path.join(cacheDir, `${key}.mp4`);

  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 1024) {
    return outPath;
  }

  const existing = inFlightVideos.get(key);
  if (existing) return existing;

  const baseName = path.basename(sourceFilePath);
  const job = runWithTranscodeSlot(async () => {
    fs.mkdirSync(cacheDir, { recursive: true });
    const tmpPath = path.join(cacheDir, `${key}.tmp.mp4`);
    onStatus?.(true, `Preparando video nativo «${baseName}» (se guarda en caché)...`);
    try {
      // Fast, universally Chromium-compatible H.264 (yuv420p) + AAC stereo + faststart
      // Forces even dimensions (trunc(iw/2)*2:trunc(ih/2)*2) so odd-sized AVI/MKV clips never fail yuv420p!
      // Handles AVI without audio via optional audio mapping (-map 0:a:0?)
      const res = await runFfmpeg(
        ffmpeg,
        [
          '-y',
          '-hide_banner',
          '-loglevel',
          'error',
          '-i',
          sourceFilePath,
          '-map',
          '0:v:0',
          '-map',
          '0:a:0?',
          '-vf',
          'scale=trunc(iw/2)*2:trunc(ih/2)*2',
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          '-tune',
          'fastdecode',
          '-threads',
          '0',
          '-crf',
          '21',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-b:a',
          '192k',
          '-ac',
          '2',
          '-movflags',
          '+faststart',
          tmpPath,
        ],
        10 * 60 * 1000
      );

      if (!res.ok || !fs.existsSync(tmpPath) || fs.statSync(tmpPath).size < 1024) {
        try {
          if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
        } catch {
          // ignore
        }
        throw new Error(
          `No se pudo convertir el video «${baseName}»: ${res.stderr.trim() || 'error de códec'}`
        );
      }

      if (fs.existsSync(outPath)) {
        try {
          fs.unlinkSync(outPath);
        } catch {
          // ignore
        }
      }
      fs.renameSync(tmpPath, outPath);
      pruneVideoCompatCache(cacheDir, outPath);
      return outPath;
    } finally {
      onStatus?.(false, '');
      inFlightVideos.delete(key);
    }
  });

  inFlightVideos.set(key, job);
  return job;
}
