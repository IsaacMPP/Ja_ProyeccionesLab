import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ensureCompatibleMp4Path,
  getCachedVideoPosterPath,
  needsVideoTranscode,
  resolveBundledFfmpegPath,
} from '../src/main/aviTranscoder';
import { isSupportedMediaExtension } from '../src/main/security';
import { detectMediaTypeFromExtension } from '../src/shared/utils';

describe('T28: Native bundled AVI video transcoding & poster cache (zero external install)', () => {
  it('recognizes .avi as playable video and converts a real AVI into cached MP4 + JPEG poster using bundled FFmpeg', async () => {
    expect(isSupportedMediaExtension('himno-001.avi')).toBe(true);
    expect(needsVideoTranscode('himno-001.avi')).toBe(true);
    expect(needsVideoTranscode('himno-001.mp4')).toBe(false);

    const det = detectMediaTypeFromExtension('.avi');
    expect(det.mediaType).toBe('video');
    expect(det.playbackCompatible).toBe(true);

    const ffmpeg = resolveBundledFfmpegPath();
    expect(ffmpeg).toBeTruthy();

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-avi-test-'));
    try {
      const aviFile = path.join(tmpDir, 'muestra.avi');
      const cacheRoot = path.join(tmpDir, 'cache');

      // Generate a real 1-second synthetic AVI (MPEG4 + PCM audio) using bundled FFmpeg
      execFileSync(
        ffmpeg!,
        [
          '-y',
          '-hide_banner',
          '-loglevel',
          'error',
          '-f',
          'lavfi',
          '-i',
          'color=c=blue:s=320x180:d=1',
          '-f',
          'lavfi',
          '-i',
          'sine=frequency=440:duration=1',
          '-c:v',
          'mpeg4',
          '-c:a',
          'pcm_s16le',
          aviFile,
        ],
        { windowsHide: true }
      );
      expect(fs.existsSync(aviFile)).toBe(true);

      // 1) Fast JPEG poster extraction for grid thumbnails
      const posterPath = await getCachedVideoPosterPath(aviFile, cacheRoot);
      expect(posterPath).toBeTruthy();
      expect(fs.existsSync(posterPath!)).toBe(true);
      expect(fs.statSync(posterPath!).size).toBeGreaterThan(200);

      // 2) Full H.264/AAC MP4 transcode + cache hit on second call
      const mp4Path1 = await ensureCompatibleMp4Path({
        sourceFilePath: aviFile,
        cacheRootDir: cacheRoot,
      });
      expect(mp4Path1.endsWith('.mp4')).toBe(true);
      expect(fs.existsSync(mp4Path1)).toBe(true);
      expect(fs.statSync(mp4Path1).size).toBeGreaterThan(1024);

      const mp4Path2 = await ensureCompatibleMp4Path({
        sourceFilePath: aviFile,
        cacheRootDir: cacheRoot,
      });
      expect(mp4Path2).toBe(mp4Path1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
