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

export function computeFileSha256(filePath: string): string {
  const hash = crypto.createHash('sha256');
  const buf = fs.readFileSync(filePath);
  hash.update(buf);
  return hash.digest('hex');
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
