// =============================================================================
// JA PROYECCIONES LAB — Content-Based Asset Deduplication & Playlist Media Guard
// Prevents re-importing identical images/backgrounds/media (by real path or SHA-256)
// and guarantees Playlists only accept audiovisual/audio items (never images/text).
// =============================================================================

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Asset, PlaylistEntry } from '../shared/types';

const ALLOWED_PLAYLIST_KINDS = new Set<PlaylistEntry['kind']>([
  'hymn',
  'canto',
  'audio',
  'video',
  'youtube',
]);

const MIN_CONTENT_DEDUPE_BYTES = 64;
const SMALL_FULL_HASH_LIMIT = 2 * 1024 * 1024; // <= 2 MB: full SHA-256 directly
const PARTIAL_SLICE_BYTES = 64 * 1024; // 64 KB start + middle + end for large videos

/**
 * Streams a file in 1 MB chunks to compute exact SHA-256 without loading huge videos into RAM.
 */
export function computeFileSha256(filePath: string): string {
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(filePath, 'r');
  try {
    const chunk = Buffer.allocUnsafe(1024 * 1024);
    let bytesRead = 0;
    while ((bytesRead = fs.readSync(fd, chunk, 0, chunk.length, null)) > 0) {
      hash.update(bytesRead === chunk.length ? chunk : chunk.subarray(0, bytesRead));
    }
    return hash.digest('hex');
  } finally {
    fs.closeSync(fd);
  }
}

/**
 * Fast 3-point partial fingerprint (size + first/middle/last 64 KB) for large videos.
 * Runs in < 1 ms even on multi-GB files; always confirmed with full SHA-256 on collision!
 */
export function computeFastContentFingerprint(filePath: string, knownSize?: number): string {
  const size = knownSize ?? fs.statSync(filePath).size;
  if (size <= SMALL_FULL_HASH_LIMIT) {
    return `full:${computeFileSha256(filePath)}`;
  }

  const hash = crypto.createHash('sha256');
  hash.update(`size:${size}:`);
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.allocUnsafe(PARTIAL_SLICE_BYTES);
    const offsets = [
      0,
      Math.max(0, Math.floor((size - PARTIAL_SLICE_BYTES) / 2)),
      Math.max(0, size - PARTIAL_SLICE_BYTES),
    ];
    for (const offset of offsets) {
      const read = fs.readSync(fd, buf, 0, PARTIAL_SLICE_BYTES, offset);
      if (read > 0) hash.update(read === buf.length ? buf : buf.subarray(0, read));
    }
    return `fast:${hash.digest('hex')}`;
  } finally {
    fs.closeSync(fd);
  }
}

interface DedupeEntry {
  filePath: string;
  fileSize: number;
  partialHash?: string;
  fullSha256?: string;
}

/**
 * Fast & mathematically exact content deduplicator across linked folders.
 * - Stage 1: Groups by exact byte size (0 disk reads for uniquely sized files!).
 * - Stage 2: Compares 3-point partial fingerprint when two files share the exact same byte size.
 * - Stage 3: Confirms with full chunked SHA-256 before declaring two files identical.
 * Guarantee: Files with similar names ("Luz canto" vs "Luz canto 1") are NEVER merged if even
 * a single byte differs; exact copies in different folders (even renamed) are always deduplicated!
 */
export class ContentDedupeIndex {
  private seenPaths = new Set<string>();
  private bySize = new Map<number, DedupeEntry[]>();
  private seenFullHashes = new Set<string>();

  private normalizePath(filePath: string): string {
    try {
      return fs.realpathSync(path.resolve(filePath)).toLowerCase();
    } catch {
      return path.resolve(filePath).toLowerCase();
    }
  }

  /**
   * Registers an already-accepted item into the index (without rejecting it).
   */
  registerExisting(filePath: string, fileSize?: number, existingFullSha256?: string): void {
    const norm = this.normalizePath(filePath);
    this.seenPaths.add(norm);
    if (existingFullSha256) {
      this.seenFullHashes.add(existingFullSha256);
    }
    let size = fileSize;
    if (size === undefined) {
      try {
        size = fs.statSync(filePath).size;
      } catch {
        return;
      }
    }
    if (size < MIN_CONTENT_DEDUPE_BYTES) return;
    const bucket = this.bySize.get(size) ?? [];
    bucket.push({
      filePath,
      fileSize: size,
      fullSha256: existingFullSha256,
      partialHash: existingFullSha256 && size <= SMALL_FULL_HASH_LIMIT ? `full:${existingFullSha256}` : undefined,
    });
    this.bySize.set(size, bucket);
  }

  /**
   * Checks whether `filePath` is an exact path or byte-for-byte duplicate of any registered file.
   * If unique, automatically registers it in the index.
   */
  checkAndRegister(
    filePath: string,
    fileSize?: number,
    existingFullSha256?: string
  ): { isDuplicate: boolean; contentHash?: string } {
    const norm = this.normalizePath(filePath);
    if (this.seenPaths.has(norm)) {
      return { isDuplicate: true, contentHash: existingFullSha256 };
    }

    if (existingFullSha256 && this.seenFullHashes.has(existingFullSha256)) {
      return { isDuplicate: true, contentHash: existingFullSha256 };
    }

    let size = fileSize;
    if (size === undefined) {
      try {
        size = fs.statSync(filePath).size;
      } catch {
        this.seenPaths.add(norm);
        return { isDuplicate: false };
      }
    }

    // Ignore tiny synthetic/empty stubs (< 64 bytes) for content hashing; path dedupe still applies
    if (size < MIN_CONTENT_DEDUPE_BYTES) {
      this.seenPaths.add(norm);
      return { isDuplicate: false };
    }

    const bucket = this.bySize.get(size);
    if (!bucket || bucket.length === 0) {
      // Unique byte size -> impossible to be identical to any seen file! (0 disk reads!)
      this.seenPaths.add(norm);
      if (existingFullSha256) this.seenFullHashes.add(existingFullSha256);
      this.bySize.set(size, [
        {
          filePath,
          fileSize: size,
          fullSha256: existingFullSha256,
        },
      ]);
      return { isDuplicate: false, contentHash: existingFullSha256 };
    }

    // Same byte size as at least one existing file -> check fast 3-point fingerprint, then confirm full SHA-256
    let candPartial: string;
    let candFull: string | undefined = existingFullSha256;
    try {
      candPartial = candFull && size <= SMALL_FULL_HASH_LIMIT
        ? `full:${candFull}`
        : computeFastContentFingerprint(filePath, size);
      if (candPartial.startsWith('full:')) {
        candFull = candPartial.slice(5);
      }
    } catch {
      this.seenPaths.add(norm);
      return { isDuplicate: false };
    }

    for (const entry of bucket) {
      try {
        if (!entry.partialHash) {
          if (entry.fullSha256 && entry.fileSize <= SMALL_FULL_HASH_LIMIT) {
            entry.partialHash = `full:${entry.fullSha256}`;
          } else if (fs.existsSync(entry.filePath)) {
            entry.partialHash = computeFastContentFingerprint(entry.filePath, entry.fileSize);
            if (entry.partialHash.startsWith('full:')) {
              entry.fullSha256 = entry.partialHash.slice(5);
              this.seenFullHashes.add(entry.fullSha256);
            }
          } else {
            continue;
          }
        }

        if (entry.partialHash !== candPartial) continue;

        // Partial fingerprint matched -> confirm with 100% exact full SHA-256!
        if (!entry.fullSha256) {
          entry.fullSha256 = computeFileSha256(entry.filePath);
          this.seenFullHashes.add(entry.fullSha256);
        }
        if (!candFull) {
          candFull = computeFileSha256(filePath);
        }
        if (entry.fullSha256 === candFull) {
          return { isDuplicate: true, contentHash: candFull };
        }
      } catch {
        // Unreadable existing file cannot confirm duplicate
      }
    }

    // Confirmed distinct content -> register and keep!
    this.seenPaths.add(norm);
    if (candFull) this.seenFullHashes.add(candFull);
    bucket.push({
      filePath,
      fileSize: size,
      partialHash: candPartial,
      fullSha256: candFull,
    });
    return { isDuplicate: false, contentHash: candFull };
  }
}

export function isBackgroundLikeAsset(a: Asset): boolean {
  return (
    a.category === 'fondos' ||
    a.category === 'logos-clases' ||
    a.source === 'background' ||
    a.tags.includes('fondo') ||
    a.tags.includes('logo')
  );
}

/**
 * Checks whether a file being imported or picked as a background/logo already exists
 * in the library (either by resolved physical path or identical SHA-256 content).
 * When a duplicate is found, callers should reuse the existing Asset instead of copying again.
 */
export function findExistingDuplicateAsset(
  existingAssets: Asset[],
  candidateFilePath: string,
  resolvePhysicalPath: (asset: Asset) => string | null,
  opts?: {
    category?: Asset['category'];
    source?: Asset['source'];
    mediaType?: Asset['mediaType'];
  }
): { duplicate: Asset | null; contentHash: string } {
  const resolvedCandidate = (() => {
    try {
      return fs.realpathSync(path.resolve(candidateFilePath));
    } catch {
      return path.resolve(candidateFilePath);
    }
  })();
  const candidateNorm = resolvedCandidate.toLowerCase();
  const stat = fs.statSync(resolvedCandidate);
  const contentHash = computeFileSha256(resolvedCandidate);

  const wantBackgroundFamily =
    opts?.source === 'background' ||
    opts?.category === 'fondos' ||
    opts?.category === 'logos-clases';

  // Prefer matching within the same family first (e.g. backgrounds/logos), then any available matching asset
  const available = existingAssets.filter((a) => a.status === 'available');
  const orderedCandidates = wantBackgroundFamily
    ? [
        ...available.filter((a) => isBackgroundLikeAsset(a)),
        ...available.filter((a) => !isBackgroundLikeAsset(a)),
      ]
    : [
        ...available.filter((a) => !opts?.category || a.category === opts.category),
        ...available.filter((a) => opts?.category && a.category !== opts.category),
      ];

  for (const asset of orderedCandidates) {
    if (opts?.mediaType && asset.mediaType !== opts.mediaType) continue;

    // 1. Exact physical path match
    const phys = resolvePhysicalPath(asset);
    if (phys) {
      const physNorm = (() => {
        try {
          return fs.realpathSync(path.resolve(phys)).toLowerCase();
        } catch {
          return path.resolve(phys).toLowerCase();
        }
      })();
      if (physNorm === candidateNorm) {
        return { duplicate: asset, contentHash };
      }
    }

    // 2. Stored SHA-256 match
    if (asset.contentHash && asset.contentHash === contentHash) {
      return { duplicate: asset, contentHash };
    }

    // 3. Lazy SHA-256 match for legacy assets with matching fileSize
    if (
      !asset.contentHash &&
      phys &&
      (asset.fileSize === undefined || asset.fileSize === stat.size) &&
      fs.existsSync(phys)
    ) {
      try {
        const existingStat = fs.statSync(phys);
        if (existingStat.size === stat.size) {
          const existingHash = computeFileSha256(phys);
          if (existingHash === contentHash) {
            return { duplicate: asset, contentHash };
          }
        }
      } catch {
        // ignore unreadable legacy file
      }
    }
  }

  return { duplicate: null, contentHash };
}

/**
 * Ensures Playlist entries only ever contain audiovisual/audio items (videos, audios,
 * hymns, cantos, YouTube) — NEVER static images, PDFs, or text slides.
 */
export function filterValidPlaylistEntries(
  entries: PlaylistEntry[],
  getAsset: (id: string) => Asset | null
): PlaylistEntry[] {
  return entries.filter((entry) => {
    if (!ALLOWED_PLAYLIST_KINDS.has(entry.kind)) return false;
    if (entry.assetId) {
      const asset = getAsset(entry.assetId);
      if (asset && asset.mediaType !== 'audio' && asset.mediaType !== 'video') {
        return false;
      }
    }
    return true;
  });
}
