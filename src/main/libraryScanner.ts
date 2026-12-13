import fs from 'node:fs';
import path from 'node:path';
import type { Asset } from '../shared/types';
import { REAL_INVENTORY_CATALOG } from '../data/catalog';
import {
  detectMediaTypeFromExtension,
  generateId,
  isPathInsideOrEqual,
  normalizeRelativePath,
  normalizeSearchText,
  shouldIgnoreScannedFile,
} from '../shared/utils';
import { isSupportedMediaExtension, resolveSafePathWithinRoot } from './security';
import { ContentDedupeIndex } from './assetDedupe';

export interface ScanFolderOutcome {
  rootPath: string;
  matchedCatalogCount: number;
  missingCatalogCount: number;
  additionalScannedCount: number;
  excludedOverlapCount: number;
  ignoredCount: number;
  updatedAssets: Asset[];
}

function inferCategoryFromRelativePath(relPath: string): {
  category: Asset['category'];
  ministry: Asset['ministry'];
} {
  const norm = normalizeSearchText(relPath);
  if (norm.startsWith('aventureros/')) return { category: 'aventureros', ministry: 'aventureros' };
  if (norm.startsWith('conquistadores/')) return { category: 'conquistadores', ministry: 'conquistadores' };
  if (norm.startsWith('guias mayores/')) return { category: 'guias-mayores', ministry: 'gm' };
  if (norm.startsWith('bandera mexicana/')) return { category: 'honores-mexico', ministry: 'mexico' };
  if (norm.startsWith('ja/')) return { category: 'ja-lj', ministry: 'ja' };
  if (norm.startsWith('videos/')) return { category: 'videos', ministry: 'general' };
  return { category: 'temas', ministry: 'general' };
}

function walkDirectoryFiles(
  rootDir: string,
  excludedRoots: string[] = []
): { files: string[]; ignoredCount: number; excludedOverlapCount: number } {
  const files: string[] = [];
  let ignoredCount = 0;
  let excludedOverlapCount = 0;
  const visited = new Set<string>();

  const resolvedExclusions = excludedRoots.map((r) => {
    try {
      return fs.realpathSync(path.resolve(r));
    } catch {
      return path.resolve(r);
    }
  });

  const realRoot = fs.realpathSync(path.resolve(rootDir));

  const visit = (currentDir: string) => {
    let realCurrent: string;
    try {
      realCurrent = fs.realpathSync(currentDir);
    } catch {
      return;
    }

    if (visited.has(realCurrent.toLowerCase())) return;
    visited.add(realCurrent.toLowerCase());

    // Component-normalized root exclusion (T13): never duplicate Himnario / Cantos / Fondos in Multimedia!
    if (
      realCurrent.toLowerCase() !== realRoot.toLowerCase() &&
      resolvedExclusions.some((ex) => isPathInsideOrEqual(realCurrent, ex))
    ) {
      excludedOverlapCount++;
      return;
    }

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(realCurrent, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const full = path.join(realCurrent, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith('.') || entry.name === '__MACOSX') {
          ignoredCount++;
          continue;
        }
        if (resolvedExclusions.some((ex) => isPathInsideOrEqual(full, ex))) {
          excludedOverlapCount++;
          continue;
        }
        visit(full);
      } else if (entry.isFile()) {
        if (shouldIgnoreScannedFile(entry.name)) {
          ignoredCount++;
          continue;
        }
        if (resolvedExclusions.some((ex) => isPathInsideOrEqual(full, ex))) {
          excludedOverlapCount++;
          continue;
        }
        const rel = normalizeRelativePath(path.relative(realRoot, full));
        files.push(rel);
      }
    }
  };

  visit(realRoot);
  return { files, ignoredCount, excludedOverlapCount };
}

/**
 * Scans the ceremonial 22-file root directory while excluding overlapping Himnario/Cantos roots (T13, T23).
 */
export function scanLibraryDirectory(
  rootPath: string,
  existingAssets: Asset[],
  excludedRoots: string[] = []
): ScanFolderOutcome {
  const now = new Date().toISOString();
  const { files, ignoredCount, excludedOverlapCount } = walkDirectoryFiles(rootPath, excludedRoots);

  const exactFileSet = new Set(files);
  const lowerToExact = new Map<string, string>();
  for (const rel of files) lowerToExact.set(rel.toLowerCase(), rel);

  const matchedRelPaths = new Set<string>();
  const catalogIds = new Set(REAL_INVENTORY_CATALOG.map((c) => c.id));

  let matchedCatalogCount = 0;
  let missingCatalogCount = 0;

  const updatedAssets: Asset[] = existingAssets.map((asset) => {
    if (asset.managedPath) {
      const exists = fs.existsSync(asset.managedPath);
      return {
        ...asset,
        status: exists ? 'available' : 'missing',
        errorMessage: exists ? undefined : 'Archivo administrado no encontrado.',
        updatedAt: now,
      };
    }

    if (asset.externalPath && !asset.relativePath) {
      const exists = fs.existsSync(asset.externalPath);
      return {
        ...asset,
        status: exists ? 'available' : 'missing',
        errorMessage: exists ? undefined : 'Archivo vinculado no encontrado.',
        updatedAt: now,
      };
    }

    if (!asset.relativePath) {
      return { ...asset, status: 'missing', updatedAt: now };
    }

    // If asset belongs to an external multimediaRoot (not ceremonial libraryRoot), validate against its own rootPath
    if (asset.rootPath && asset.rootPath.toLowerCase() !== path.resolve(rootPath).toLowerCase()) {
      const check = resolveSafePathWithinRoot(asset.rootPath, asset.relativePath);
      return {
        ...asset,
        status: check.ok ? 'available' : 'missing',
        errorMessage: check.ok ? undefined : check.error,
        updatedAt: now,
      };
    }

    const normRel = normalizeRelativePath(asset.relativePath);
    const foundRel =
      (exactFileSet.has(normRel) ? normRel : undefined) ??
      lowerToExact.get(normRel.toLowerCase());

    if (foundRel) {
      const check = resolveSafePathWithinRoot(rootPath, foundRel);
      if (check.ok && check.resolvedPath) {
        matchedRelPaths.add(foundRel.toLowerCase());
        const stat = fs.statSync(check.resolvedPath);
        if (catalogIds.has(asset.id)) matchedCatalogCount++;
        return {
          ...asset,
          relativePath: foundRel,
          fileSize: stat.size,
          mtimeMs: stat.mtimeMs,
          status: 'available',
          errorMessage: undefined,
          updatedAt: now,
        };
      }
      if (catalogIds.has(asset.id)) missingCatalogCount++;
      return { ...asset, status: 'error', errorMessage: check.error, updatedAt: now };
    }

    if (catalogIds.has(asset.id)) missingCatalogCount++;
    return {
      ...asset,
      status: 'missing',
      errorMessage: `No encontrado en ${normRel}`,
      updatedAt: now,
    };
  });

  // Seed content deduplicator with all currently available assets so additional scanned files
  // never duplicate an identical byte-for-byte video/image/audio already in the library
  const dedupeIndex = new ContentDedupeIndex();
  for (const a of updatedAssets) {
    if (a.status !== 'available') continue;
    const phys = a.managedPath
      ? a.managedPath
      : a.relativePath
        ? path.resolve(a.rootPath || rootPath, a.relativePath)
        : a.externalPath;
    if (phys) dedupeIndex.registerExisting(phys, a.fileSize, a.contentHash);
  }

  let additionalScannedCount = 0;
  for (const rel of files) {
    if (matchedRelPaths.has(rel.toLowerCase())) continue;
    if (!isSupportedMediaExtension(rel)) continue;

    const check = resolveSafePathWithinRoot(rootPath, rel);
    if (!check.ok || !check.resolvedPath) continue;

    const stat = fs.statSync(check.resolvedPath);
    const dedupeRes = dedupeIndex.checkAndRegister(check.resolvedPath, stat.size);
    if (dedupeRes.isDuplicate) continue;

    const ext = path.extname(rel);
    const detected = detectMediaTypeFromExtension(ext);
    const { category, ministry } = inferCategoryFromRelativePath(rel);
    const baseName = path.basename(rel, ext);

    updatedAssets.push({
      id: generateId('asset'),
      category,
      ministry,
      displayName: baseName,
      relativePath: rel,
      mimeType: detected.mimeType,
      mediaType: detected.mediaType,
      tags: [category, ministry, detected.mediaType],
      fileSize: stat.size,
      mtimeMs: stat.mtimeMs,
      contentHash: dedupeRes.contentHash,
      status: 'available',
      codecWarning: detected.compatibilityNote,
      source: 'scanned',
      updatedAt: now,
    });
    additionalScannedCount++;
  }

  return {
    rootPath,
    matchedCatalogCount,
    missingCatalogCount,
    additionalScannedCount,
    excludedOverlapCount,
    ignoredCount,
    updatedAssets,
  };
}

/**
 * Scans additional Multimedia folders while strictly excluding Himnario, Cantos Juveniles,
 * and ceremonial roots if overlapping (T13).
 */
export function scanAdditionalMultimediaFolders(
  multimediaRoots: string[],
  excludedRoots: string[],
  existingAssets: Asset[]
): Asset[] {
  const now = new Date().toISOString();
  const dedupeIndex = new ContentDedupeIndex();
  const keptExisting: Asset[] = [];

  // Keep non-scanned/catalog assets first and deduplicate any legacy byte-identical scanned multimedia copies
  for (const asset of existingAssets) {
    const phys = asset.managedPath
      ? asset.managedPath
      : asset.rootPath && asset.relativePath
        ? path.resolve(asset.rootPath, asset.relativePath)
        : asset.externalPath;

    const isScannedMultimedia =
      asset.source === 'scanned' &&
      Boolean(asset.rootPath) &&
      asset.tags.includes('multimedia');

    if (isScannedMultimedia && phys && fs.existsSync(phys)) {
      const checkDup = dedupeIndex.checkAndRegister(phys, asset.fileSize, asset.contentHash);
      if (checkDup.isDuplicate) {
        continue;
      }
      keptExisting.push(
        checkDup.contentHash && !asset.contentHash
          ? { ...asset, contentHash: checkDup.contentHash }
          : asset
      );
    } else {
      if (asset.status === 'available' && phys) {
        dedupeIndex.registerExisting(phys, asset.fileSize, asset.contentHash);
      }
      keptExisting.push(asset);
    }
  }

  const existingKeys = new Set(
    keptExisting
      .filter((a) => a.rootPath && a.relativePath)
      .map((a) => `${a.rootPath!.toLowerCase()}::${a.relativePath!.toLowerCase()}`)
  );

  const added: Asset[] = [];

  for (const root of multimediaRoots) {
    if (!fs.existsSync(root)) continue;
    const realRoot = fs.realpathSync(path.resolve(root));
    const { files } = walkDirectoryFiles(realRoot, excludedRoots);

    for (const rel of files) {
      if (!isSupportedMediaExtension(rel)) continue;
      const key = `${realRoot.toLowerCase()}::${rel.toLowerCase()}`;
      if (existingKeys.has(key)) continue;

      const check = resolveSafePathWithinRoot(realRoot, rel);
      if (!check.ok || !check.resolvedPath) continue;

      const stat = fs.statSync(check.resolvedPath);
      // Exact content check (size -> 3-point partial hash -> full SHA-256 confirmation):
      // omits byte-identical copies across folders while preserving distinct files with similar names!
      const dedupeRes = dedupeIndex.checkAndRegister(check.resolvedPath, stat.size);
      if (dedupeRes.isDuplicate) continue;

      const ext = path.extname(rel);
      const detected = detectMediaTypeFromExtension(ext);

      added.push({
        id: generateId('med'),
        category:
          detected.mediaType === 'pdf'
            ? 'documentos'
            : detected.mediaType === 'video'
              ? 'videos'
              : 'temas',
        ministry: 'general',
        displayName: path.basename(rel, ext),
        rootPath: realRoot,
        relativePath: rel,
        mimeType: detected.mimeType,
        mediaType: detected.mediaType,
        tags: ['multimedia', detected.mediaType],
        fileSize: stat.size,
        mtimeMs: stat.mtimeMs,
        contentHash: dedupeRes.contentHash,
        status: 'available',
        codecWarning: detected.compatibilityNote,
        source: 'scanned',
        updatedAt: now,
      });
      existingKeys.add(key);
    }
  }

  return [...keptExisting, ...added];
}
