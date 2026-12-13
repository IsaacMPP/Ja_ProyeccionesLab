import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  FolderScanDiagnostic,
  HymnalCollectionId,
  HymnalMediaItem,
} from '../shared/types';
import {
  detectMediaTypeFromExtension,
  normalizeRelativePath,
  shouldIgnoreScannedFile,
} from '../shared/utils';
import { ContentDedupeIndex } from './assetDedupe';

const CATALOGABLE_AV_EXTS = new Set([
  '.mp4',
  '.m4v',
  '.webm',
  '.mov',
  '.mkv',
  '.avi',
  '.wmv',
  '.mpeg',
  '.mpg',
  '.mp3',
  '.m4a',
  '.wav',
  '.ogg',
  '.flac',
]);

export function buildStableHymnalItemId(
  collectionId: HymnalCollectionId,
  realFullKey: string
): string {
  const digest = crypto.createHash('sha1').update(realFullKey.toLowerCase()).digest('hex').slice(0, 20);
  return `${collectionId}:${digest}`;
}

export function parseHymnFilename(baseName: string): {
  number: number | null;
  numberLabel: string | null;
  title: string;
} {
  const cleaned = baseName.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  const match = cleaned.match(
    /^(?:himno\s*|h\.?\s*|#\s*)?(\d{1,4})(?:\s*[-._–—)\]]+\s*|\s+)(.+)$/i
  );
  if (match) {
    const num = parseInt(match[1], 10);
    const rawTitle = match[2].replace(/^[-._–—\s]+/, '').trim();
    if (Number.isFinite(num) && rawTitle.length > 0) {
      return {
        number: num,
        numberLabel: String(num).padStart(3, '0'),
        title: rawTitle,
      };
    }
  }

  const onlyNum = cleaned.match(/^(?:himno\s*)?(\d{1,4})$/i);
  if (onlyNum) {
    const num = parseInt(onlyNum[1], 10);
    return {
      number: num,
      numberLabel: String(num).padStart(3, '0'),
      title: `Himno ${String(num).padStart(3, '0')}`,
    };
  }

  return { number: null, numberLabel: null, title: cleaned || baseName };
}

/**
 * Scans a single folder recursively for a Hymnal or Cantos Juveniles collection.
 * - Handles Windows reparse points / redirected Documents via realpathSync
 * - Prevents symlink cycles using visitedRealDirs set
 * - Separates file detection from codec compatibility (Section 6, T11, T12)
 * - Produces full diagnostic report for zero-file troubleshooting!
 */
function resolveNormalizedRoots(roots?: string[]): string[] {
  if (!roots || roots.length === 0) return [];
  const out: string[] = [];
  for (const r of roots) {
    if (!r) continue;
    try {
      out.push(fs.realpathSync(path.resolve(r)).toLowerCase());
    } catch {
      out.push(path.resolve(r).toLowerCase());
    }
  }
  return out;
}

export function isPathInsideAnyRoot(targetPath: string, normalizedRoots: string[]): boolean {
  if (normalizedRoots.length === 0) return false;
  const target = targetPath.toLowerCase();
  for (const root of normalizedRoots) {
    if (target === root || target.startsWith(root + path.sep) || target.startsWith(`${root}/`)) {
      return true;
    }
  }
  return false;
}

export function scanHymnalRootWithDiagnostics(
  collectionId: HymnalCollectionId,
  chosenPath: string,
  excludeRoots?: string[]
): { items: HymnalMediaItem[]; diagnostic: FolderScanDiagnostic } {
  const now = new Date().toISOString();
  const errors: string[] = [];
  const extensions: Record<string, number> = {};
  const sampleNames: string[] = [];
  let entriesCount = 0;
  let subfoldersCount = 0;
  let compatibleCount = 0;
  let incompatibleCount = 0;

  let resolvedPath = chosenPath;
  try {
    resolvedPath = fs.realpathSync(path.resolve(chosenPath));
  } catch (err) {
    errors.push(`No se pudo resolver la ruta real (${chosenPath}): ${(err as Error).message}`);
    return {
      items: [],
      diagnostic: {
        collectionId,
        chosenPath,
        resolvedPath,
        scannedAt: now,
        entriesCount: 0,
        subfoldersCount: 0,
        extensions,
        compatibleCount: 0,
        incompatibleCount: 0,
        errors,
        sampleNames,
      },
    };
  }

  const items: HymnalMediaItem[] = [];
  const visitedRealDirs = new Set<string>();
  const normalizedExcluded = resolveNormalizedRoots(excludeRoots);

  if (isPathInsideAnyRoot(resolvedPath, normalizedExcluded)) {
    return {
      items: [],
      diagnostic: {
        collectionId,
        chosenPath,
        resolvedPath,
        scannedAt: now,
        entriesCount: 0,
        subfoldersCount: 0,
        extensions,
        compatibleCount: 0,
        incompatibleCount: 0,
        errors: [
          'Carpeta omitida automáticamente porque pertenece a la otra colección (Himnario vs Cantos JA).',
        ],
        sampleNames,
      },
    };
  }

  const visit = (dir: string) => {
    let realDir: string;
    try {
      realDir = fs.realpathSync(dir);
    } catch (err) {
      errors.push(`Sin acceso a carpeta ${dir}: ${(err as Error).message}`);
      return;
    }

    // Prevent symlink / Windows junction cycles & cross-collection leakage
    if (isPathInsideAnyRoot(realDir, normalizedExcluded)) return;
    if (visitedRealDirs.has(realDir.toLowerCase())) return;
    visitedRealDirs.add(realDir.toLowerCase());

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(realDir, { withFileTypes: true });
    } catch (err) {
      errors.push(`No se pudo leer ${realDir}: ${(err as Error).message}`);
      return;
    }

    for (const entry of entries) {
      entriesCount++;
      const fullPath = path.join(realDir, entry.name);

      let isDir = entry.isDirectory();
      let isFile = entry.isFile();
      if (entry.isSymbolicLink()) {
        try {
          const st = fs.statSync(fullPath);
          isDir = st.isDirectory();
          isFile = st.isFile();
        } catch {
          continue;
        }
      }

      if (isDir) {
        if (entry.name.startsWith('.') || entry.name === '__MACOSX') continue;
        subfoldersCount++;
        visit(fullPath);
      } else if (isFile) {
        if (shouldIgnoreScannedFile(entry.name)) continue;
        const ext = path.extname(entry.name).toLowerCase() || '(sin-ext)';
        extensions[ext] = (extensions[ext] ?? 0) + 1;
        if (sampleNames.length < 8) sampleNames.push(entry.name);

        if (!CATALOGABLE_AV_EXTS.has(ext)) {
          incompatibleCount++;
          continue;
        }

        let stat: fs.Stats;
        try {
          stat = fs.statSync(fullPath);
        } catch (err) {
          errors.push(`No se pudo inspeccionar ${entry.name}: ${(err as Error).message}`);
          continue;
        }

        const rel = normalizeRelativePath(path.relative(resolvedPath, fullPath));
        const baseName = path.basename(entry.name, path.extname(entry.name));
        const parsed = parseHymnFilename(baseName);
        const detected = detectMediaTypeFromExtension(ext);
        const mediaType = detected.mediaType === 'audio' ? 'audio' : 'video';

        if (detected.playbackCompatible) compatibleCount++;
        else incompatibleCount++;

        items.push({
          id: `${collectionId}:${resolvedPath.toLowerCase()}::${rel.toLowerCase()}`,
          collectionId,
          rootPath: resolvedPath,
          relativePath: rel,
          fileName: entry.name,
          extension: ext,
          number: parsed.number,
          numberLabel: parsed.numberLabel,
          title: parsed.title,
          mediaType,
          mimeType: detected.mimeType,
          fileSize: stat.size,
          mtimeMs: stat.mtimeMs,
          playbackCompatible: detected.playbackCompatible,
          compatibilityNote: detected.compatibilityNote,
        });
      }
    }
  };

  visit(resolvedPath);

  if (items.length === 0 && errors.length === 0) {
    errors.push(
      entriesCount === 0
        ? 'La carpeta está vacía o Windows no devolvió archivos visibles. Prueba «Seleccionar archivos directamente».'
        : `Se encontraron ${entriesCount} elemento(s), pero ninguno corresponde a formatos audiovisuales catalogables (${Object.keys(extensions).join(', ') || 'ninguna extensión'}).`
    );
  }

  return {
    items: sortHymnalItemsNaturally(items),
    diagnostic: {
      collectionId,
      chosenPath,
      resolvedPath,
      scannedAt: now,
      entriesCount,
      subfoldersCount,
      extensions,
      compatibleCount,
      incompatibleCount,
      errors,
      sampleNames,
    },
  };
}

export function sortHymnalItemsNaturally(items: HymnalMediaItem[]): HymnalMediaItem[] {
  return [...items].sort((a, b) => {
    if (a.number !== null && b.number !== null) {
      if (a.number !== b.number) return a.number - b.number;
      return a.fileName.localeCompare(b.fileName, 'es-MX', { numeric: true });
    }
    if (a.number !== null) return -1;
    if (b.number !== null) return 1;
    return a.title.localeCompare(b.title, 'es-MX', { numeric: true });
  });
}

export function scanMultipleHymnalRoots(
  collectionId: HymnalCollectionId,
  roots: string[],
  excludeRoots?: string[]
): { items: HymnalMediaItem[]; diagnostics: FolderScanDiagnostic[] } {
  const dedup = new Map<string, HymnalMediaItem>();
  const contentDedupe = new ContentDedupeIndex();
  const diagnostics: FolderScanDiagnostic[] = [];

  for (const r of roots) {
    const res = scanHymnalRootWithDiagnostics(collectionId, r, excludeRoots);
    diagnostics.push(res.diagnostic);
    for (const item of res.items) {
      // Deduplicate by exact path AND byte-identical content (size -> partial hash -> full SHA-256),
      // while preserving distinct files with similar names (e.g. "Luz canto" vs "Luz canto 1")!
      const fullPath = path.resolve(item.rootPath, item.relativePath);
      const realFullKey = fullPath.toLowerCase();
      if (dedup.has(realFullKey)) continue;
      const contentCheck = contentDedupe.checkAndRegister(fullPath, item.fileSize);
      if (contentCheck.isDuplicate) continue;
      dedup.set(realFullKey, item);
    }
  }

  return {
    items: sortHymnalItemsNaturally(Array.from(dedup.values())),
    diagnostics,
  };
}

/**
 * Non-blocking async scanner for slow USB drives with real-time progress callbacks.
 * Yields to the Electron event loop every ~20 entries so the UI never freezes!
 */
export async function scanMultipleHymnalRootsAsync(
  collectionId: HymnalCollectionId,
  roots: string[],
  onProgress?: (info: { scanned: number; found: number; currentFile: string }) => void,
  excludeRoots?: string[]
): Promise<{ items: HymnalMediaItem[]; diagnostics: FolderScanDiagnostic[] }> {
  const dedup = new Map<string, HymnalMediaItem>();
  const contentDedupe = new ContentDedupeIndex();
  const diagnostics: FolderScanDiagnostic[] = [];
  const normalizedExcluded = resolveNormalizedRoots(excludeRoots);
  let totalScanned = 0;

  for (const chosenPath of roots) {
    const now = new Date().toISOString();
    const errors: string[] = [];
    const extensions: Record<string, number> = {};
    const sampleNames: string[] = [];
    let entriesCount = 0;
    let subfoldersCount = 0;
    let compatibleCount = 0;
    let incompatibleCount = 0;

    let resolvedPath = chosenPath;
    try {
      resolvedPath = await fs.promises.realpath(path.resolve(chosenPath));
    } catch (err) {
      errors.push(`No se pudo resolver la ruta real (${chosenPath}): ${(err as Error).message}`);
      diagnostics.push({
        collectionId,
        chosenPath,
        resolvedPath,
        scannedAt: now,
        entriesCount: 0,
        subfoldersCount: 0,
        extensions,
        compatibleCount: 0,
        incompatibleCount: 0,
        errors,
        sampleNames,
      });
      continue;
    }

    if (isPathInsideAnyRoot(resolvedPath, normalizedExcluded)) {
      diagnostics.push({
        collectionId,
        chosenPath,
        resolvedPath,
        scannedAt: now,
        entriesCount: 0,
        subfoldersCount: 0,
        extensions,
        compatibleCount: 0,
        incompatibleCount: 0,
        errors: [
          'Carpeta omitida automáticamente porque pertenece a la otra colección (Himnario vs Cantos JA).',
        ],
        sampleNames,
      });
      continue;
    }

    const visitedDirs = new Set<string>();
    const dirQueue: string[] = [resolvedPath];

    while (dirQueue.length > 0) {
      const currentDir = dirQueue.shift()!;
      let realDir = currentDir;
      try {
        realDir = await fs.promises.realpath(currentDir);
      } catch {
        continue;
      }
      if (isPathInsideAnyRoot(realDir, normalizedExcluded)) continue;
      if (visitedDirs.has(realDir.toLowerCase())) continue;
      visitedDirs.add(realDir.toLowerCase());

      let entries: fs.Dirent[];
      try {
        entries = await fs.promises.readdir(realDir, { withFileTypes: true });
      } catch (err) {
        errors.push(`Sin acceso a ${realDir}: ${(err as Error).message}`);
        continue;
      }

      for (const entry of entries) {
        const full = path.join(realDir, entry.name);
        if (entry.isDirectory()) {
          if (!entry.name.startsWith('.') && entry.name !== '__MACOSX') {
            subfoldersCount++;
            dirQueue.push(full);
          }
          continue;
        }
        if (!entry.isFile()) continue;
        if (shouldIgnoreScannedFile(entry.name)) continue;

        entriesCount++;
        totalScanned++;
        if (sampleNames.length < 10) sampleNames.push(entry.name);

        const ext = path.extname(entry.name).toLowerCase() || '(sin extensión)';
        extensions[ext] = (extensions[ext] ?? 0) + 1;

        if (!CATALOGABLE_AV_EXTS.has(ext)) {
          incompatibleCount++;
        } else {
          const detected = detectMediaTypeFromExtension(ext);
          if (detected.mediaType === 'video' || detected.mediaType === 'audio') {
            if (detected.playbackCompatible) compatibleCount++;
            else incompatibleCount++;

            let fileSize = 0;
            let mtimeMs = 0;
            try {
              const st = await fs.promises.stat(full);
              fileSize = st.size;
              mtimeMs = st.mtimeMs;
            } catch {
              // ignore stat error
            }

            const relPath = normalizeRelativePath(path.relative(resolvedPath, full));
            const baseName = path.basename(entry.name, ext);
            const parsed = parseHymnFilename(baseName);
            const realFullKey = path.resolve(resolvedPath, relPath).toLowerCase();

            if (!dedup.has(realFullKey)) {
              const contentCheck = contentDedupe.checkAndRegister(full, fileSize);
              if (!contentCheck.isDuplicate) {
                dedup.set(realFullKey, {
                  id: buildStableHymnalItemId(collectionId, realFullKey),
                  collectionId,
                  rootPath: resolvedPath,
                  relativePath: relPath,
                  fileName: entry.name,
                  extension: ext,
                  number: parsed.number,
                  numberLabel: parsed.numberLabel,
                  title: parsed.title,
                  mediaType: detected.mediaType,
                  mimeType: detected.mimeType,
                  fileSize,
                  mtimeMs,
                  playbackCompatible: detected.playbackCompatible,
                  compatibilityNote: detected.compatibilityNote,
                });
              }
            }
          } else {
            incompatibleCount++;
          }
        }

        if (totalScanned % 20 === 0) {
          onProgress?.({ scanned: totalScanned, found: dedup.size, currentFile: entry.name });
          await new Promise<void>((r) => setImmediate(r));
        }
      }
    }

    diagnostics.push({
      collectionId,
      chosenPath,
      resolvedPath,
      scannedAt: now,
      entriesCount,
      subfoldersCount,
      extensions,
      compatibleCount,
      incompatibleCount,
      errors,
      sampleNames,
    });
  }

  onProgress?.({ scanned: totalScanned, found: dedup.size, currentFile: 'Ordenando catálogo...' });
  return {
    items: sortHymnalItemsNaturally(Array.from(dedup.values())),
    diagnostics,
  };
}
