// =============================================================================
// JA PROYECCIONES LAB — Portable Mode & Internal Self-Contained Folder Manager
// Auto-creates JA-Proyecciones-Datos/ next to the portable EXE with structured
// folders for Biblias, Himnario, Cantos, Multimedia, Fondos, Emblemas, PDFs & Iconos
// =============================================================================

import fs from 'node:fs';
import path from 'node:path';
import type { Asset } from '../shared/types';
import { detectMediaTypeFromExtension, generateId } from '../shared/utils';
import { parseBibleContent } from '../shared/bibleParser';
import { scanMultipleHymnalRoots, scanMultipleHymnalRootsAsync } from './hymnalScanner';
import type { OperationProgress } from '../shared/types';
import { scanAdditionalMultimediaFolders, scanLibraryDirectory } from './libraryScanner';
import { ContentDedupeIndex } from './assetDedupe';
import type { JaProyeccionesDatabase } from './database';

export interface PortableLayout {
  isPortable: boolean;
  baseDir: string;
  dataRoot: string;
  systemDir: string;
  bibliasDir: string;
  himnarioDir: string;
  cantosDir: string;
  multimediaDir: string;
  fondosDir: string;
  emblemasDir: string;
  presentacionesDir: string;
  iconosDir: string;
}

export interface PortableSyncResult {
  isPortable: boolean;
  dataRoot: string;
  importedBiblesCount: number;
  hymnalCount: number;
  cantosCount: number;
  multimediaAddedCount: number;
  backgroundsAddedCount: number;
  pdfsAddedCount: number;
  ceremonialMatchedCount: number;
  errors: string[];
}

const README_TEXT = `=================================================================
  JA PROYECCIONES LAB — CARPETAS INTERNAS PORTABLES
=================================================================

Copia tus archivos locales dentro de estas carpetas y luego pulsa
"Sincronizar carpetas internas" (o simplemente reinicia la app):

  01-Biblias/                -> Archivos .fsb (FreeShow), .json o .csv
  02-Himnario-Adventista/    -> Videos/pistas del Himnario Adventista (613+)
  03-Cantos-Juveniles/       -> Videos/pistas de Cantos Juveniles
  04-Multimedia/             -> Videos, imágenes y audios generales
  05-Fondos-y-Logos/         -> Fondos 16:9 y logos oficiales PNG/WebP
  06-Emblemas-Ceremoniales/  -> Inventario ceremonial (AVENTUREROS, CONQUISTADORES, etc.)
  07-Presentaciones-PDF/     -> Sermones y presentaciones en PDF
  08-Iconos/                 -> Icono personalizado del sistema (.png / .ico)
  _sistema/                  -> Base de datos SQLite y respaldos (NO borrar)

Nota: Puedes copiar toda la carpeta de JA Proyecciones Portable
a una memoria USB o a otra computadora (Windows / macOS) sin perder tus datos.
`;

/**
 * Detects whether the app is running in portable mode:
 * - electron-builder Windows portable sets process.env.PORTABLE_EXECUTABLE_DIR
 * - Or a portable folder has `portable.flag` or `JA-Proyecciones-Datos` alongside the EXE
 */
export function resolvePortableLayout(opts: {
  execPath: string;
  defaultUserData: string;
  env?: NodeJS.ProcessEnv;
  forcePortableBaseDir?: string;
}): PortableLayout {
  const env = opts.env ?? process.env;
  const exeDir = path.dirname(opts.execPath);
  const isInsideMacAppBundle =
    process.platform === 'darwin' && /[/\\][^/\\]+\.app[/\\]Contents[/\\]MacOS$/i.test(exeDir);

  let isPortable = false;
  let baseDir = opts.defaultUserData;

  if (opts.forcePortableBaseDir) {
    isPortable = true;
    baseDir = path.resolve(opts.forcePortableBaseDir);
  } else if (env.PORTABLE_EXECUTABLE_DIR && env.PORTABLE_EXECUTABLE_DIR.trim().length > 0) {
    isPortable = true;
    baseDir = path.resolve(env.PORTABLE_EXECUTABLE_DIR);
  } else if (isInsideMacAppBundle) {
    // On macOS, never write portable data inside *.app/Contents/MacOS (read-only / translocated).
    // Only enable portable mode if portable.flag or JA-Proyecciones-Datos sits next to the .app bundle.
    const appBundleParent = path.resolve(exeDir, '..', '..', '..');
    if (
      fs.existsSync(path.join(appBundleParent, 'portable.flag')) ||
      fs.existsSync(path.join(appBundleParent, 'JA-Proyecciones-Datos'))
    ) {
      try {
        fs.accessSync(appBundleParent, fs.constants.W_OK);
        isPortable = true;
        baseDir = appBundleParent;
      } catch {
        isPortable = false;
        baseDir = opts.defaultUserData;
      }
    }
  } else if (
    fs.existsSync(path.join(exeDir, 'portable.flag')) ||
    fs.existsSync(path.join(exeDir, 'JA-Proyecciones-Datos'))
  ) {
    isPortable = true;
    baseDir = exeDir;
  }

  const dataRoot = path.join(baseDir, 'JA-Proyecciones-Datos');
  return {
    isPortable,
    baseDir,
    dataRoot,
    systemDir: path.join(dataRoot, '_sistema'),
    bibliasDir: path.join(dataRoot, '01-Biblias'),
    himnarioDir: path.join(dataRoot, '02-Himnario-Adventista'),
    cantosDir: path.join(dataRoot, '03-Cantos-Juveniles'),
    multimediaDir: path.join(dataRoot, '04-Multimedia'),
    fondosDir: path.join(dataRoot, '05-Fondos-y-Logos'),
    emblemasDir: path.join(dataRoot, '06-Emblemas-Ceremoniales'),
    presentacionesDir: path.join(dataRoot, '07-Presentaciones-PDF'),
    iconosDir: path.join(dataRoot, '08-Iconos'),
  };
}

/**
 * Creates the internal portable directory tree if missing (safe & idempotent).
 */
export function ensurePortableFolders(layout: PortableLayout): void {
  const dirs = [
    layout.dataRoot,
    layout.systemDir,
    layout.bibliasDir,
    layout.himnarioDir,
    layout.cantosDir,
    layout.multimediaDir,
    layout.fondosDir,
    layout.emblemasDir,
    layout.presentacionesDir,
    layout.iconosDir,
  ];
  for (const d of dirs) {
    fs.mkdirSync(d, { recursive: true });
  }
  const readmePath = path.join(layout.dataRoot, 'LEEME-CARPETAS.txt');
  if (!fs.existsSync(readmePath)) {
    fs.writeFileSync(readmePath, README_TEXT, 'utf-8');
  }
}

function addRootIfMissing(list: string[], root: string): string[] {
  const normTarget = path.resolve(root).toLowerCase();
  if (list.some((r) => path.resolve(r).toLowerCase() === normTarget)) return list;
  return [...list, path.resolve(root)];
}

function scanFlatFilesIntoAssets(
  dir: string,
  opts: {
    category: Asset['category'];
    source: Asset['source'];
    allowedMediaTypes: Asset['mediaType'][];
    existingAssets: Asset[];
  }
): Asset[] {
  if (!fs.existsSync(dir)) return [];
  const dedupeIndex = new ContentDedupeIndex();
  for (const a of opts.existingAssets) {
    if (a.status !== 'available') continue;
    const phys = a.managedPath || (a.rootPath && a.relativePath ? path.resolve(a.rootPath, a.relativePath) : a.externalPath);
    if (phys) dedupeIndex.registerExisting(phys, a.fileSize, a.contentHash);
  }
  const now = new Date().toISOString();
  const added: Asset[] = [];

  const walk = (cur: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(cur, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        if (!entry.name.startsWith('.')) walk(full);
      } else if (entry.isFile()) {
        const resolved = path.resolve(full);
        const ext = path.extname(entry.name);
        const det = detectMediaTypeFromExtension(ext);
        if (!opts.allowedMediaTypes.includes(det.mediaType)) continue;
        const stat = fs.statSync(resolved);
        const dedupeRes = dedupeIndex.checkAndRegister(resolved, stat.size);
        if (dedupeRes.isDuplicate) continue;
        added.push({
          id: generateId(opts.category === 'fondos' ? 'bg' : opts.category === 'documentos' ? 'pdf' : 'med'),
          category: opts.category,
          ministry: 'general',
          displayName: path.basename(entry.name, ext),
          externalPath: resolved,
          mimeType: det.mimeType,
          mediaType: det.mediaType,
          tags: [opts.category, 'portable'],
          fileSize: stat.size,
          mtimeMs: stat.mtimeMs,
          contentHash: dedupeRes.contentHash,
          status: 'available',
          codecWarning: det.compatibilityNote,
          source: opts.source,
          updatedAt: now,
        });
      }
    }
  };
  walk(dir);
  return added;
}

/**
 * Synchronizes all internal portable folders into SQLite cleanly (non-destructive, idempotent).
 */
export function syncPortableFolders(
  layout: PortableLayout,
  db: JaProyeccionesDatabase
): PortableSyncResult {
  ensurePortableFolders(layout);
  const errors: string[] = [];

  // 1) Link internal folders into settings without removing any custom folders user added
  const currentSettings = db.getSettings();
  const nextSettings = db.updateSettings({
    hymnalRoots: addRootIfMissing(currentSettings.hymnalRoots, layout.himnarioDir),
    cantosRoots: addRootIfMissing(currentSettings.cantosRoots, layout.cantosDir),
    multimediaRoots: addRootIfMissing(currentSettings.multimediaRoots, layout.multimediaDir),
    backgroundsRoots: addRootIfMissing(currentSettings.backgroundsRoots, layout.fondosDir),
    libraryRoot: currentSettings.libraryRoot || layout.emblemasDir,
  });

  // 2) Auto-import new Bible files (.fsb / .json / .csv) placed inside 01-Biblias/
  let importedBiblesCount = 0;
  const existingSources = new Set(db.listBibleVersions().map((v) => v.source.toLowerCase()));
  if (fs.existsSync(layout.bibliasDir)) {
    const bibleEntries = fs.readdirSync(layout.bibliasDir, { withFileTypes: true });
    for (const entry of bibleEntries) {
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!['.fsb', '.json', '.csv'].includes(ext)) continue;
      if (existingSources.has(entry.name.toLowerCase())) continue;
      try {
        const raw = fs.readFileSync(path.join(layout.bibliasDir, entry.name), 'utf-8');
        const parsed = parseBibleContent(raw, entry.name);
        if (parsed.verses.length > 0) {
          db.importBibleVersion(parsed.version, parsed.verses);
          existingSources.add(entry.name.toLowerCase());
          importedBiblesCount++;
        } else {
          errors.push(`Biblia ${entry.name}: 0 versículos válidos`);
        }
      } catch (err) {
        errors.push(`Biblia ${entry.name}: ${err instanceof Error ? err.message : 'error de lectura'}`);
      }
    }
  }

  // 3) Scan Himnario Adventista & Cantos Juveniles (strictly isolated — hymns never leak into Cantos JA)
  const hymnalScan = scanMultipleHymnalRoots('himnario', nextSettings.hymnalRoots, nextSettings.cantosRoots);
  db.saveHymnalItems('himnario', hymnalScan.items);

  const hymnalFileSet = new Set(
    hymnalScan.items.map((it) => path.resolve(it.rootPath, it.relativePath).toLowerCase())
  );
  const cantosScan = scanMultipleHymnalRoots('cantos-juveniles', nextSettings.cantosRoots, nextSettings.hymnalRoots);
  const cleanCantos = cantosScan.items.filter(
    (it) => !hymnalFileSet.has(path.resolve(it.rootPath, it.relativePath).toLowerCase())
  );
  db.saveHymnalItems('cantos-juveniles', cleanCantos);

  const prevDiags = db
    .getScanDiagnostics()
    .filter((d) => d.collectionId !== 'himnario' && d.collectionId !== 'cantos-juveniles');
  db.saveScanDiagnostics([...hymnalScan.diagnostics, ...cantosScan.diagnostics, ...prevDiags]);

  // 4) Scan 06-Emblemas-Ceremoniales (if non-empty or configured)
  let ceremonialMatchedCount = 0;
  let allAssets = db.listAssets();
  if (nextSettings.libraryRoot && fs.existsSync(nextSettings.libraryRoot)) {
    const excluded = [
      ...nextSettings.hymnalRoots,
      ...nextSettings.cantosRoots,
      ...nextSettings.backgroundsRoots,
    ];
    const cerRes = scanLibraryDirectory(nextSettings.libraryRoot, allAssets, excluded);
    ceremonialMatchedCount = cerRes.matchedCatalogCount;
    allAssets = cerRes.updatedAssets;
    db.bulkSaveAssets(allAssets);
  }

  // 5) Scan 04-Multimedia (excluding Himnario/Cantos/Fondos)
  const beforeMed = allAssets.length;
  const excludedForMed = [
    ...nextSettings.hymnalRoots,
    ...nextSettings.cantosRoots,
    ...nextSettings.backgroundsRoots,
  ];
  allAssets = scanAdditionalMultimediaFolders(nextSettings.multimediaRoots, excludedForMed, allAssets);
  const multimediaAddedCount = allAssets.length - beforeMed;

  // 6) Scan 05-Fondos-y-Logos
  const newBgs = scanFlatFilesIntoAssets(layout.fondosDir, {
    category: 'fondos',
    source: 'background',
    allowedMediaTypes: ['image', 'video'],
    existingAssets: allAssets,
  });
  allAssets = [...allAssets, ...newBgs];

  // 7) Scan 07-Presentaciones-PDF
  const newPdfs = scanFlatFilesIntoAssets(layout.presentacionesDir, {
    category: 'documentos',
    source: 'imported',
    allowedMediaTypes: ['pdf'],
    existingAssets: allAssets,
  });
  allAssets = [...allAssets, ...newPdfs];

  if (multimediaAddedCount > 0 || newBgs.length > 0 || newPdfs.length > 0) {
    db.bulkSaveAssets(allAssets);
  }

  return {
    isPortable: layout.isPortable,
    dataRoot: layout.dataRoot,
    importedBiblesCount,
    hymnalCount: hymnalScan.items.length,
    cantosCount: cleanCantos.length,
    multimediaAddedCount,
    backgroundsAddedCount: newBgs.length,
    pdfsAddedCount: newPdfs.length,
    ceremonialMatchedCount,
    errors,
  };
}

const yieldTick = () => new Promise<void>((resolve) => setImmediate(resolve));

/**
 * Non-blocking USB-safe async portable folder synchronization with real progress updates.
 * Batches ALL SQLite writes and flushes to disk ONCE asynchronously at the end!
 */
export async function syncPortableFoldersAsync(
  layout: PortableLayout,
  db: JaProyeccionesDatabase,
  onProgress?: (p: OperationProgress) => void
): Promise<PortableSyncResult> {
  const emit = (title: string, detail: string, current: number, total: number) => {
    onProgress?.({
      active: true,
      title,
      detail,
      current,
      total,
      percent: total > 0 ? Math.min(100, Math.round((current / total) * 100)) : null,
    });
  };

  ensurePortableFolders(layout);
  const errors: string[] = [];
  db.beginBatch();

  try {
    emit('Sincronizando carpetas internas', 'Verificando rutas portables...', 5, 100);
    await yieldTick();

    const currentSettings = db.getSettings();
    const nextSettings = db.updateSettings({
      hymnalRoots: addRootIfMissing(currentSettings.hymnalRoots, layout.himnarioDir),
      cantosRoots: addRootIfMissing(currentSettings.cantosRoots, layout.cantosDir),
      multimediaRoots: addRootIfMissing(currentSettings.multimediaRoots, layout.multimediaDir),
      backgroundsRoots: addRootIfMissing(currentSettings.backgroundsRoots, layout.fondosDir),
      libraryRoot: currentSettings.libraryRoot || layout.emblemasDir,
    });

    // 1) Biblias (.fsb / .json / .csv)
    let importedBiblesCount = 0;
    const existingSources = new Set(db.listBibleVersions().map((v) => v.source.toLowerCase()));
    if (fs.existsSync(layout.bibliasDir)) {
      const bibleEntries = (await fs.promises.readdir(layout.bibliasDir, { withFileTypes: true })).filter(
        (e) => e.isFile() && ['.fsb', '.json', '.csv'].includes(path.extname(e.name).toLowerCase())
      );
      for (let i = 0; i < bibleEntries.length; i++) {
        const entry = bibleEntries[i];
        if (existingSources.has(entry.name.toLowerCase())) continue;
        emit(
          'Importando Biblias locales',
          `${entry.name} (${i + 1}/${bibleEntries.length})`,
          10 + Math.round(((i + 1) / Math.max(1, bibleEntries.length)) * 20),
          100
        );
        await yieldTick();
        try {
          const raw = await fs.promises.readFile(path.join(layout.bibliasDir, entry.name), 'utf-8');
          await yieldTick();
          const parsed = parseBibleContent(raw, entry.name);
          if (parsed.verses.length > 0) {
            db.importBibleVersion(parsed.version, parsed.verses);
            existingSources.add(entry.name.toLowerCase());
            importedBiblesCount++;
          } else {
            errors.push(`Biblia ${entry.name}: 0 versículos válidos`);
          }
        } catch (err) {
          errors.push(`Biblia ${entry.name}: ${err instanceof Error ? err.message : 'error de lectura'}`);
        }
      }
    }

    // 2) Himnario Adventista (async)
    emit('Escaneando Himnario Adventista', 'Leyendo carpeta...', 35, 100);
    const hymnalScan = await scanMultipleHymnalRootsAsync(
      'himnario',
      nextSettings.hymnalRoots,
      (info) => {
        emit(
          'Escaneando Himnario Adventista',
          `${info.found} encontrados · ${info.currentFile}`,
          35 + Math.min(20, Math.floor(info.scanned / 35)),
          100
        );
      },
      nextSettings.cantosRoots
    );
    db.saveHymnalItems('himnario', hymnalScan.items);

    // 3) Cantos Juveniles (async — strictly excludes Himnario roots & items)
    emit('Escaneando Cantos Juveniles', 'Leyendo carpeta...', 60, 100);
    const hymnalFileSet = new Set(
      hymnalScan.items.map((it) => path.resolve(it.rootPath, it.relativePath).toLowerCase())
    );
    const cantosScan = await scanMultipleHymnalRootsAsync(
      'cantos-juveniles',
      nextSettings.cantosRoots,
      (info) => {
        emit('Escaneando Cantos Juveniles', `${info.found} encontrados · ${info.currentFile}`, 65, 100);
      },
      nextSettings.hymnalRoots
    );
    const cleanCantos = cantosScan.items.filter(
      (it) => !hymnalFileSet.has(path.resolve(it.rootPath, it.relativePath).toLowerCase())
    );
    db.saveHymnalItems('cantos-juveniles', cleanCantos);

    const prevDiags = db
      .getScanDiagnostics()
      .filter((d) => d.collectionId !== 'himnario' && d.collectionId !== 'cantos-juveniles');
    db.saveScanDiagnostics([...hymnalScan.diagnostics, ...cantosScan.diagnostics, ...prevDiags]);
    await yieldTick();

    // 4) Ceremonial & Multimedia & Fondos & PDFs
    emit('Escaneando Emblemas y Multimedia', 'Actualizando catálogo...', 75, 100);
    await yieldTick();
    let ceremonialMatchedCount = 0;
    let allAssets = db.listAssets();
    const excluded = [
      ...nextSettings.hymnalRoots,
      ...nextSettings.cantosRoots,
      ...nextSettings.backgroundsRoots,
    ];
    if (nextSettings.libraryRoot && fs.existsSync(nextSettings.libraryRoot)) {
      const cerRes = scanLibraryDirectory(nextSettings.libraryRoot, allAssets, excluded);
      ceremonialMatchedCount = cerRes.matchedCatalogCount;
      allAssets = cerRes.updatedAssets;
    }

    const beforeMed = allAssets.length;
    allAssets = scanAdditionalMultimediaFolders(nextSettings.multimediaRoots, excluded, allAssets);
    const multimediaAddedCount = allAssets.length - beforeMed;

    emit('Escaneando Fondos y PDFs', 'Buscando imágenes, logos y presentaciones...', 85, 100);
    await yieldTick();

    const newBgs = scanFlatFilesIntoAssets(layout.fondosDir, {
      category: 'fondos',
      source: 'background',
      allowedMediaTypes: ['image', 'video'],
      existingAssets: allAssets,
    });
    allAssets = [...allAssets, ...newBgs];

    const newPdfs = scanFlatFilesIntoAssets(layout.presentacionesDir, {
      category: 'documentos',
      source: 'imported',
      allowedMediaTypes: ['pdf'],
      existingAssets: allAssets,
    });
    allAssets = [...allAssets, ...newPdfs];

    db.bulkSaveAssets(allAssets);

    emit('Guardando índice en disco', 'Escribiendo base de datos SQLite...', 95, 100);
    await yieldTick();
    await db.endBatchAsync();

    onProgress?.({ active: false, title: '', detail: '', current: 100, total: 100, percent: 100 });

    return {
      isPortable: layout.isPortable,
      dataRoot: layout.dataRoot,
      importedBiblesCount,
      hymnalCount: hymnalScan.items.length,
      cantosCount: cleanCantos.length,
      multimediaAddedCount,
      backgroundsAddedCount: newBgs.length,
      pdfsAddedCount: newPdfs.length,
      ceremonialMatchedCount,
      errors,
    };
  } catch (err) {
    await db.endBatchAsync();
    onProgress?.({ active: false, title: '', detail: '', current: 0, total: 0, percent: null });
    throw err;
  }
}
