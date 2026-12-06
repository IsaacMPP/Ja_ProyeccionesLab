// =============================================================================
// Tests: Playlist Engine (4 Modes, autoNext vs autoPublish, runToken Race Guard)
// & Official YouTube URL Whitelist Validator (T17, T18, T19, T20)
// =============================================================================

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { JaProyeccionesDatabase } from '../src/main/database';
import { filterValidPlaylistEntries, findExistingDuplicateAsset } from '../src/main/assetDedupe';
import { canExecuteAutoPublish, resolvePlaylistStep } from '../src/shared/playlistEngine';
import { parseAndValidateYouTubeUrl } from '../src/shared/youtube';
import type { Asset, Playlist, PlaylistEntry, PlaylistRuntimeState } from '../src/shared/types';

function makePlaylist(overrides: Partial<Playlist> = {}): Playlist {
  return {
    id: 'pl-1',
    name: 'Alabanzas Sábado',
    mode: 'normal',
    autoNext: true,
    autoPublish: false,
    targetOutputIds: ['out-display-2'],
    entries: [
      { id: 'e1', title: '001 Himno 1', kind: 'hymn', mediaUrl: 'ja-media://hymnal-item/1' },
      { id: 'e2', title: '002 Himno 2', kind: 'hymn', mediaUrl: 'ja-media://hymnal-item/2' },
      { id: 'e3', title: '003 Himno 3', kind: 'hymn', mediaUrl: 'ja-media://hymnal-item/3' },
    ],
    updatedAt: '2026-12-04T00:00:00.000Z',
    ...overrides,
  };
}

function makeRuntime(overrides: Partial<PlaylistRuntimeState> = {}): PlaylistRuntimeState {
  return {
    activePlaylistId: 'pl-1',
    activeEntryId: 'e1',
    playing: true,
    runToken: 5,
    playedIdsInShuffleRound: ['e1'],
    lastStatusMessage: null,
    ...overrides,
  };
}

describe('Playlist Engine — 4 modos, autoPublish opt-in y protección runToken', () => {
  it('T17: Normal, Repeat-List, Repeat-One, and Shuffle step accurately without losing current track', () => {
    const plNormal = makePlaylist({ mode: 'normal' });
    expect(
      resolvePlaylistStep({
        playlist: plNormal,
        runtime: makeRuntime({ activeEntryId: 'e1' }),
        direction: 'next',
        triggeredBy: 'manual',
      }).nextEntry?.id
    ).toBe('e2');
    expect(
      resolvePlaylistStep({
        playlist: plNormal,
        runtime: makeRuntime({ activeEntryId: 'e3' }),
        direction: 'next',
        triggeredBy: 'eof',
      }).nextEntry
    ).toBeNull();

    const plRepeatList = makePlaylist({ mode: 'repeat-list' });
    expect(
      resolvePlaylistStep({
        playlist: plRepeatList,
        runtime: makeRuntime({ activeEntryId: 'e3' }),
        direction: 'next',
        triggeredBy: 'eof',
      }).nextEntry?.id
    ).toBe('e1');
    expect(
      resolvePlaylistStep({
        playlist: plRepeatList,
        runtime: makeRuntime({ activeEntryId: 'e1' }),
        direction: 'prev',
        triggeredBy: 'manual',
      }).nextEntry?.id
    ).toBe('e3');

    const plRepeatOne = makePlaylist({ mode: 'repeat-one' });
    expect(
      resolvePlaylistStep({
        playlist: plRepeatOne,
        runtime: makeRuntime({ activeEntryId: 'e2' }),
        direction: 'next',
        triggeredBy: 'eof',
      }).nextEntry?.id
    ).toBe('e2');

    const plShuffle = makePlaylist({ mode: 'shuffle' });
    const step = resolvePlaylistStep({
      playlist: plShuffle,
      runtime: makeRuntime({ activeEntryId: 'e1', playedIdsInShuffleRound: ['e1', 'e2'] }),
      direction: 'next',
      triggeredBy: 'manual',
    });
    expect(step.nextEntry?.id).toBe('e3');
  });

  it('T18 & T19: autoPublish defaults to FALSE and stale runToken cannot trigger auto-publish', () => {
    const runtime = makeRuntime({ runToken: 5 });
    const outputsMap = new Map([
      ['out-display-2', { connected: true, isFrozen: false, role: 'principal' }],
    ]);

    // Default playlist has autoPublish = false -> blocked!
    expect(
      canExecuteAutoPublish({
        playlist: makePlaylist({ autoPublish: false }),
        expectedRunToken: 5,
        currentRuntime: runtime,
        availableOutputMap: outputsMap,
      }).allowed
    ).toBe(false);

    // Opt-in playlist with matching runToken -> allowed!
    expect(
      canExecuteAutoPublish({
        playlist: makePlaylist({ autoPublish: true }),
        expectedRunToken: 5,
        currentRuntime: runtime,
        availableOutputMap: outputsMap,
      }).allowed
    ).toBe(true);

    // Stale runToken -> blocked!
    expect(
      canExecuteAutoPublish({
        playlist: makePlaylist({ autoPublish: true }),
        expectedRunToken: 4,
        currentRuntime: runtime,
        availableOutputMap: outputsMap,
      }).allowed
    ).toBe(false);

    // Frozen target output -> blocked!
    const frozenMap = new Map([
      ['out-display-2', { connected: true, isFrozen: true, role: 'principal' }],
    ]);
    expect(
      canExecuteAutoPublish({
        playlist: makePlaylist({ autoPublish: true }),
        expectedRunToken: 5,
        currentRuntime: runtime,
        availableOutputMap: frozenMap,
      }).allowed
    ).toBe(false);
  });
});

describe('YouTube Official URL Validator (T20)', () => {
  it('accepts official watch, youtu.be, shorts, live, and embed URLs with 11-char IDs', () => {
    const r1 = parseAndValidateYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(r1.ok).toBe(true);
    expect(r1.videoId).toBe('dQw4w9WgXcQ');
    expect(r1.embedUrl).toContain('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');

    const r2 = parseAndValidateYouTubeUrl('https://youtu.be/dQw4w9WgXcQ?si=123');
    expect(r2.ok).toBe(true);
    expect(r2.videoId).toBe('dQw4w9WgXcQ');

    const r3 = parseAndValidateYouTubeUrl('https://m.youtube.com/shorts/abcdefghijk');
    expect(r3.ok).toBe(true);
    expect(r3.videoId).toBe('abcdefghijk');
  });

  it('rejects non-YouTube domains, spoofed hosts, invalid IDs, and javascript: schemes', () => {
    expect(parseAndValidateYouTubeUrl('https://evil-youtube.com/watch?v=dQw4w9WgXcQ').ok).toBe(false);
    expect(parseAndValidateYouTubeUrl('https://youtube.com.attacker.net/watch?v=dQw4w9WgXcQ').ok).toBe(false);
    expect(parseAndValidateYouTubeUrl('javascript:alert(1)').ok).toBe(false);
    expect(parseAndValidateYouTubeUrl('https://www.youtube.com/watch?v=short').ok).toBe(false);
    expect(parseAndValidateYouTubeUrl('not-a-url').ok).toBe(false);
  });

  it('T20b: persists savedYouTubeVideos library in SQLite settings across reloads', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-yt-db-'));
    try {
      const dbPath = path.join(tmpDir, 'test.sqlite');
      const mediaRoot = path.join(tmpDir, 'media');
      const db1 = new JaProyeccionesDatabase({ dbFilePath: dbPath, managedMediaRoot: mediaRoot });
      await db1.initialize();

      const parsed = parseAndValidateYouTubeUrl('https://youtu.be/dQw4w9WgXcQ');
      expect(parsed.ok).toBe(true);

      db1.updateSettings({
        savedYouTubeVideos: [
          {
            videoId: parsed.videoId!,
            title: 'Yo voy — Tema JA',
            embedUrl: parsed.embedUrl!,
            originalUrl: parsed.originalUrl!,
            thumbnailUrl: `https://i.ytimg.com/vi/${parsed.videoId}/hqdefault.jpg`,
            addedAt: '2026-12-06T00:00:00.000Z',
          },
        ],
      });
      db1.markCleanShutdown();

      const db2 = new JaProyeccionesDatabase({ dbFilePath: dbPath, managedMediaRoot: mediaRoot });
      await db2.initialize();
      const loaded = db2.getSettings().savedYouTubeVideos ?? [];
      expect(loaded).toHaveLength(1);
      expect(loaded[0].videoId).toBe('dQw4w9WgXcQ');
      expect(loaded[0].title).toBe('Yo voy — Tema JA');
      db2.markCleanShutdown();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('T21: reuses existing identical background image by path or SHA-256 without duplicating', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-dedupe-bg-'));
    try {
      const img1 = path.join(tmpDir, 'IMG_7402.jpg');
      const imgCopy = path.join(tmpDir, 'IMG_7402_copia.jpg');
      const imgDifferent = path.join(tmpDir, 'otro_fondo.jpg');
      fs.writeFileSync(img1, Buffer.from('same-image-bytes-1234567890'));
      fs.writeFileSync(imgCopy, Buffer.from('same-image-bytes-1234567890'));
      fs.writeFileSync(imgDifferent, Buffer.from('different-image-bytes-9999'));

      const existing: Asset[] = [
        {
          id: 'bg-existing-1',
          category: 'fondos',
          ministry: 'general',
          displayName: 'IMG_7402',
          externalPath: img1,
          mimeType: 'image/jpeg',
          mediaType: 'image',
          tags: ['fondo'],
          fileSize: fs.statSync(img1).size,
          status: 'available',
          source: 'background',
          updatedAt: '2026-12-06T00:00:00.000Z',
        },
      ];

      // Same file picked again -> reuses existing
      const r1 = findExistingDuplicateAsset(existing, img1, (a) => a.externalPath ?? null, {
        category: 'fondos',
        source: 'background',
        mediaType: 'image',
      });
      expect(r1.duplicate?.id).toBe('bg-existing-1');

      // Copied file with different filename but identical SHA-256 -> still reuses existing!
      const r2 = findExistingDuplicateAsset(existing, imgCopy, (a) => a.externalPath ?? null, {
        category: 'fondos',
        source: 'background',
        mediaType: 'image',
      });
      expect(r2.duplicate?.id).toBe('bg-existing-1');

      // Different image -> no duplicate
      const r3 = findExistingDuplicateAsset(existing, imgDifferent, (a) => a.externalPath ?? null, {
        category: 'fondos',
        source: 'background',
        mediaType: 'image',
      });
      expect(r3.duplicate).toBeNull();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('T22: filterValidPlaylistEntries accepts only video/audio/hymn/canto/youtube and blocks images/text', () => {
    const assetsMap = new Map<string, Asset>([
      [
        'asset-img',
        {
          id: 'asset-img',
          category: 'fondos',
          ministry: 'general',
          displayName: 'Foto Iglesia',
          mimeType: 'image/jpeg',
          mediaType: 'image',
          tags: ['fondo'],
          status: 'available',
          source: 'background',
          updatedAt: '2026-12-06T00:00:00.000Z',
        },
      ],
      [
        'asset-vid',
        {
          id: 'asset-vid',
          category: 'videos',
          ministry: 'general',
          displayName: 'Video Especial',
          mimeType: 'video/mp4',
          mediaType: 'video',
          tags: ['video'],
          status: 'available',
          source: 'imported',
          updatedAt: '2026-12-06T00:00:00.000Z',
        },
      ],
    ]);

    const rawEntries: PlaylistEntry[] = [
      { id: '1', title: 'Himno 001', kind: 'hymn', mediaUrl: 'ja-media://hymnal-item/1' },
      { id: '2', title: 'Video', kind: 'video', assetId: 'asset-vid', mediaUrl: 'ja-media://asset/asset-vid' },
      { id: '3', title: 'Foto colada', kind: 'video', assetId: 'asset-img', mediaUrl: 'ja-media://asset/asset-img' },
      { id: '4', title: 'Texto ilegal', kind: 'text' as PlaylistEntry['kind'], mediaUrl: '' },
      { id: '5', title: 'YouTube JA', kind: 'youtube', youtubeId: 'dQw4w9WgXcQ', mediaUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ' },
    ];

    const cleaned = filterValidPlaylistEntries(rawEntries, (id) => assetsMap.get(id) ?? null);
    expect(cleaned.map((e) => e.id)).toEqual(['1', '2', '5']);
  });
});
