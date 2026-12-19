import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { type Database } from 'sql.js';
import type {
  Asset,
  BibleStyleConfig,
  BibleVerse,
  BibleVersion,
  Candidate,
  FolderScanDiagnostic,
  HymnalCollectionId,
  HymnalMediaItem,
  ManualTextSlideData,
  Playlist,
  Program,
  Settings,
  Slide,
  Song,
} from '../shared/types';
import { createInitialAssets } from '../data/catalog';
import { BUILTIN_SLIDE_TEMPLATES } from '../shared/slideTemplates';
import {
  createDefaultSettings,
  DEFAULT_BIBLE_STYLE,
  normalizeSearchText,
} from '../shared/utils';

const CURRENT_SCHEMA_VERSION = 2;

// Comprehensive Spanish + FreeShow + English Bible book aliases & abbreviations
const BOOK_ABBREVS: Record<string, string> = {
  gn: 'genesis',
  gen: 'genesis',
  ge: 'genesis',
  ex: 'exodo',
  exo: 'exodo',
  lv: 'levitico',
  lev: 'levitico',
  nm: 'numeros',
  num: 'numeros',
  dt: 'deuteronomio',
  deu: 'deuteronomio',
  deut: 'deuteronomio',
  jos: 'josue',
  jue: 'jueces',
  juec: 'jueces',
  jc: 'jueces',
  rt: 'rut',
  ruth: 'rut',
  '1 s': '1 samuel',
  '1 sa': '1 samuel',
  '1 sam': '1 samuel',
  '2 s': '2 samuel',
  '2 sa': '2 samuel',
  '2 sam': '2 samuel',
  '1 r': '1 reyes',
  '1 re': '1 reyes',
  '1 rey': '1 reyes',
  '2 r': '2 reyes',
  '2 re': '2 reyes',
  '2 rey': '2 reyes',
  '1 cr': '1 cronicas',
  '1 cro': '1 cronicas',
  '1 cron': '1 cronicas',
  '2 cr': '2 cronicas',
  '2 cro': '2 cronicas',
  '2 cron': '2 cronicas',
  esd: 'esdras',
  ezr: 'esdras',
  neh: 'nehemias',
  ne: 'nehemias',
  est: 'ester',
  es: 'ester',
  jb: 'job',
  sal: 'salmos',
  salmo: 'salmos',
  ps: 'salmos',
  psalm: 'salmos',
  psalms: 'salmos',
  pr: 'proverbios',
  pro: 'proverbios',
  prov: 'proverbios',
  ec: 'eclesiastes',
  ecl: 'eclesiastes',
  ecles: 'eclesiastes',
  cnt: 'cantares',
  cant: 'cantares',
  cantar: 'cantares',
  'cantar de los cantares': 'cantares',
  is: 'isaias',
  isa: 'isaias',
  jr: 'jeremias',
  jer: 'jeremias',
  lm: 'lamentaciones',
  lam: 'lamentaciones',
  ez: 'ezequiel',
  eze: 'ezequiel',
  ezeq: 'ezequiel',
  dn: 'daniel',
  dan: 'daniel',
  os: 'oseas',
  ose: 'oseas',
  jl: 'joel',
  jol: 'joel',
  am: 'amos',
  abd: 'abdias',
  ob: 'abdias',
  jon: 'jonas',
  mi: 'miqueas',
  miq: 'miqueas',
  nah: 'nahum',
  na: 'nahum',
  hab: 'habacuc',
  sof: 'sofonias',
  hag: 'hageo',
  hg: 'hageo',
  zac: 'zacarias',
  zc: 'zacarias',
  mal: 'malaquias',
  ml: 'malaquias',
  mt: 'mateo',
  mat: 'mateo',
  mr: 'marcos',
  mc: 'marcos',
  mar: 'marcos',
  lc: 'lucas',
  luc: 'lucas',
  lk: 'lucas',
  jn: 'juan',
  jua: 'juan',
  john: 'juan',
  hch: 'hechos',
  hech: 'hechos',
  acts: 'hechos',
  ro: 'romanos',
  rom: 'romanos',
  '1 co': '1 corintios',
  '1 cor': '1 corintios',
  '2 co': '2 corintios',
  '2 cor': '2 corintios',
  ga: 'galatas',
  gal: 'galatas',
  ef: 'efesios',
  efe: 'efesios',
  fil: 'filipenses',
  flp: 'filipenses',
  col: 'colosenses',
  '1 ts': '1 tesalonicenses',
  '1 tes': '1 tesalonicenses',
  '2 ts': '2 tesalonicenses',
  '2 tes': '2 tesalonicenses',
  '1 ti': '1 timoteo',
  '1 tim': '1 timoteo',
  '1 tm': '1 timoteo',
  '2 ti': '2 timoteo',
  '2 tim': '2 timoteo',
  '2 tm': '2 timoteo',
  tit: 'tito',
  tt: 'tito',
  flm: 'filemon',
  film: 'filemon',
  heb: 'hebreos',
  he: 'hebreos',
  stg: 'santiago',
  sant: 'santiago',
  st: 'santiago',
  '1 pe': '1 pedro',
  '1 ped': '1 pedro',
  '1 p': '1 pedro',
  '2 pe': '2 pedro',
  '2 ped': '2 pedro',
  '2 p': '2 pedro',
  '1 jn': '1 juan',
  '1 jua': '1 juan',
  '2 jn': '2 juan',
  '2 jua': '2 juan',
  '3 jn': '3 juan',
  '3 jua': '3 juan',
  jud: 'judas',
  ap: 'apocalipsis',
  apo: 'apocalipsis',
  apoc: 'apocalipsis',
  rev: 'apocalipsis',
};

function canonicalizeBibleBookName(raw: string): { canonical: string; numPrefix: string; core: string } {
  let s = normalizeSearchText(raw)
    .replace(/[.,;:()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Normalize leading ordinal/Roman numerals (1a, 1ª, 1ra, I, II, III, Primera, Segunda, Tercera)
  s = s
    .replace(/^(?:primera|1ra|1a|1ª|1°|i)\s+/i, '1 ')
    .replace(/^(?:segunda|2da|2a|2ª|2°|ii)\s+/i, '2 ')
    .replace(/^(?:tercera|3ra|3a|3ª|3°|iii)\s+/i, '3 ')
    // Split glued number+book like "1co", "1jn", "1juan", "2timoteo"
    .replace(/^([1-3])([a-z])/, '$1 $2')
    // Strip common liturgical prefixes found in FreeShow .fsb Spanish Bibles
    .replace(/^(?:el\s+)?(?:santo\s+)?evangelio\s+segun\s+/i, '')
    .replace(/^(?:epistola|carta)\s+(?:de\s+san\s+pablo\s+)?a\s+los\s+/i, '')
    .replace(/^(?:el\s+)?libro\s+de\s+(?:los\s+|las\s+)?/i, '')
    .replace(/^segun\s+/i, '')
    .replace(/^(?:san|santo|s)\s+/i, '')
    .replace(/^los\s+hechos(?:\s+de\s+los\s+apostoles)?$/i, 'hechos')
    .replace(/^hechos\s+de\s+los\s+apostoles$/i, 'hechos')
    .replace(/^revelacion$/i, 'apocalipsis')
    .replace(/\s+/g, ' ')
    .trim();

  // Also strip "san " after a leading number (e.g. "1 san juan" -> "1 juan")
  s = s.replace(/^([1-3])\s+(?:de\s+)?(?:san|santo|s)\s+/, '$1 ');

  const mapped = BOOK_ABBREVS[s] ?? s;
  const numMatch = mapped.match(/^([1-3])\s+(.+)$/);
  return {
    canonical: mapped,
    numPrefix: numMatch ? numMatch[1] : '',
    core: numMatch ? numMatch[2] : mapped,
  };
}

function parseBibleReferenceQuery(trimmed: string): {
  rawBook: string;
  chapter: number;
  startVerse: number | null;
  endVerse: number | null;
} | null {
  // Supports:
  // "Juan 3:15", "juan 3:15-18", "Juan 3:15 - 18", "Juan 3:15 al 18", "Juan 3 15", "Juan 3 15-18",
  // "Juan 3,15-18", "1 Corintios 13:4-7", "1ª Juan 4:8", "Cantar de los Cantares 2:1-4", "Salmos 23"
  const m = trimmed.match(
    /^(.+?)\s+(\d{1,3})(?:\s*(?:[:.,]|\s+)\s*(\d{1,3})(?:\s*(?:[-–—]|al|a)\s*(\d{1,3}))?)?$/i
  );
  if (!m) return null;
  const rawBook = m[1].trim();
  if (!rawBook || !/[a-zA-ZáéíóúÁÉÍÓÚñÑ]/.test(rawBook)) return null;
  const chapter = Number(m[2]);
  const v1 = m[3] ? Number(m[3]) : null;
  const v2 = m[4] ? Number(m[4]) : v1;
  if (!Number.isFinite(chapter) || chapter <= 0) return null;
  if (v1 !== null && v2 !== null) {
    return {
      rawBook,
      chapter,
      startVerse: Math.min(v1, v2),
      endVerse: Math.max(v1, v2),
    };
  }
  return { rawBook, chapter, startVerse: null, endVerse: null };
}

export interface DatabaseInitOptions {
  dbFilePath: string;
  managedMediaRoot: string;
  wasmBinaryPath?: string;
}

export class JaProyeccionesDatabase {
  private db!: Database;
  private dbFilePath: string;
  private managedMediaRoot: string;
  private wasmBinaryPath?: string;
  private batchDepth = 0;
  private persistQueue: Promise<void> = Promise.resolve();
  private hymnalItemIndex: Map<string, HymnalMediaItem> | null = null;
  public recoveredFromUncleanExit = false;

  constructor(opts: DatabaseInitOptions) {
    this.dbFilePath = opts.dbFilePath;
    this.managedMediaRoot = opts.managedMediaRoot;
    this.wasmBinaryPath = opts.wasmBinaryPath;
  }

  async initialize(): Promise<void> {
    fs.mkdirSync(path.dirname(this.dbFilePath), { recursive: true });
    fs.mkdirSync(this.managedMediaRoot, { recursive: true });

    const SQL = await initSqlJs({
      locateFile: (file: string) => {
        if (this.wasmBinaryPath && fs.existsSync(this.wasmBinaryPath)) {
          return this.wasmBinaryPath;
        }
        return path.resolve('node_modules/sql.js/dist', file);
      },
    });

    if (fs.existsSync(this.dbFilePath)) {
      try {
        const buffer = fs.readFileSync(this.dbFilePath);
        this.db = new SQL.Database(new Uint8Array(buffer));
        this.runMigrations();
        this.seedDefaultsIfEmpty();
      } catch {
        try {
          fs.copyFileSync(this.dbFilePath, `${this.dbFilePath}.corrupt.${Date.now()}`);
        } catch {
          // ignore backup failure if disk is read-only
        }
        this.db = new SQL.Database();
        this.runMigrations();
        this.seedDefaultsIfEmpty();
      }
    } else {
      this.db = new SQL.Database();
      this.runMigrations();
      this.seedDefaultsIfEmpty();
    }

    this.checkAndMarkSessionOpen();
    this.persistAtomic();
  }

  private runMigrations(): void {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS schema_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS assets (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS hymnal_collections (
        collection_id TEXT PRIMARY KEY,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS scan_diagnostics (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS programs (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS playlists (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS candidates (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_candidates_event ON candidates(event_id);
      CREATE TABLE IF NOT EXISTS slides (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS bible_styles (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS custom_templates (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS songs (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS bible_versions (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS bible_verses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        version_id TEXT NOT NULL,
        book TEXT NOT NULL,
        book_norm TEXT NOT NULL,
        chapter INTEGER NOT NULL,
        verse INTEGER NOT NULL,
        text TEXT NOT NULL,
        text_norm TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_bible_lookup ON bible_verses(version_id, book_norm, chapter, verse);
    `);

    this.db.run(`INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('schema_version', ?)`, [
      String(CURRENT_SCHEMA_VERSION),
    ]);
  }

  private seedDefaultsIfEmpty(): void {
    const sCount = Number(this.db.exec(`SELECT COUNT(*) FROM settings`)[0]?.values[0]?.[0] ?? 0);
    if (sCount === 0) {
      this.db.run(`INSERT INTO settings (id, data) VALUES (1, ?)`, [
        JSON.stringify(createDefaultSettings(this.managedMediaRoot)),
      ]);
    }

    const aCount = Number(this.db.exec(`SELECT COUNT(*) FROM assets`)[0]?.values[0]?.[0] ?? 0);
    if (aCount === 0) {
      const stmt = this.db.prepare(`INSERT INTO assets (id, data, updated_at) VALUES (?, ?, ?)`);
      for (const a of createInitialAssets()) {
        stmt.run([a.id, JSON.stringify(a), a.updatedAt]);
      }
      stmt.free();
    }

    const slCount = Number(this.db.exec(`SELECT COUNT(*) FROM slides`)[0]?.values[0]?.[0] ?? 0);
    if (slCount === 0) {
      const stmt = this.db.prepare(`INSERT INTO slides (id, data, updated_at) VALUES (?, ?, ?)`);
      for (const sl of BUILTIN_SLIDE_TEMPLATES) {
        stmt.run([sl.id, JSON.stringify(sl), sl.updatedAt]);
      }
      stmt.free();
    }

    const bsCount = Number(
      this.db.exec(`SELECT COUNT(*) FROM bible_styles`)[0]?.values[0]?.[0] ?? 0
    );
    if (bsCount === 0) {
      this.db.run(`INSERT INTO bible_styles (id, data) VALUES (?, ?)`, [
        DEFAULT_BIBLE_STYLE.id,
        JSON.stringify(DEFAULT_BIBLE_STYLE),
      ]);
    }
  }

  private checkAndMarkSessionOpen(): void {
    const prev = this.db.exec(`SELECT value FROM schema_meta WHERE key = 'session_state'`)[0]
      ?.values[0]?.[0];
    if (prev === 'open') this.recoveredFromUncleanExit = true;
    this.db.run(`INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('session_state', 'open')`);
  }

  markCleanShutdown(): void {
    if (!this.db) return;
    this.db.run(
      `INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('session_state', 'closed')`
    );
    this.persistAtomic();
    this.db.close();
  }

  beginBatch(): void {
    this.batchDepth++;
  }

  async endBatchAsync(): Promise<void> {
    this.batchDepth = Math.max(0, this.batchDepth - 1);
    if (this.batchDepth === 0) {
      await this.persistAtomicAsync();
    }
  }

  private makeUniqueTempPath(): string {
    return `${this.dbFilePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  }

  persistAtomic(): void {
    if (this.batchDepth > 0) return;
    const data = this.db.export();
    const tmp = this.makeUniqueTempPath();
    try {
      fs.writeFileSync(tmp, Buffer.from(data));
      fs.renameSync(tmp, this.dbFilePath);
    } catch (err) {
      try {
        if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
      } catch {
        // ignore cleanup error
      }
      throw err;
    }
  }

  async persistAtomicAsync(): Promise<void> {
    if (this.batchDepth > 0) return;
    const data = this.db.export();
    const run = async () => {
      const tmp = this.makeUniqueTempPath();
      try {
        await fs.promises.writeFile(tmp, Buffer.from(data));
        await fs.promises.rename(tmp, this.dbFilePath);
      } catch (err) {
        try {
          if (fs.existsSync(tmp)) await fs.promises.unlink(tmp);
        } catch {
          // ignore cleanup error
        }
        throw err;
      }
    };
    const next = this.persistQueue.then(run, run);
    this.persistQueue = next.catch(() => {});
    return next;
  }

  // ---- SETTINGS ----
  getSettings(): Settings {
    const raw = this.db.exec(`SELECT data FROM settings WHERE id = 1`)[0]?.values[0]?.[0];
    const defaults = createDefaultSettings(this.managedMediaRoot);
    if (!raw || typeof raw !== 'string') return defaults;
    try {
      const parsed = JSON.parse(raw) as Partial<Settings>;
      return {
        ...defaults,
        ...parsed,
        shortcuts: { ...defaults.shortcuts, ...(parsed.shortcuts ?? {}) },
      };
    } catch {
      return defaults;
    }
  }

  updateSettings(patch: Partial<Settings>): Settings {
    const current = this.getSettings();
    const merged: Settings = {
      ...current,
      ...patch,
      shortcuts: { ...current.shortcuts, ...(patch.shortcuts ?? {}) },
    };
    this.db.run(`INSERT OR REPLACE INTO settings (id, data) VALUES (1, ?)`, [
      JSON.stringify(merged),
    ]);
    this.persistAtomic();
    return merged;
  }

  // ---- ASSETS ----
  listAssets(): Asset[] {
    const res = this.db.exec(`SELECT data FROM assets ORDER BY id ASC`);
    if (!res[0]) return [];
    return res[0].values.map((r) => JSON.parse(String(r[0])) as Asset);
  }

  getAsset(id: string): Asset | null {
    const stmt = this.db.prepare(`SELECT data FROM assets WHERE id = ?`);
    stmt.bind([id]);
    const found = stmt.step() ? (JSON.parse(String(stmt.get()[0])) as Asset) : null;
    stmt.free();
    return found;
  }

  saveAsset(asset: Asset): Asset {
    const updated = { ...asset, updatedAt: new Date().toISOString() };
    this.db.run(`INSERT OR REPLACE INTO assets (id, data, updated_at) VALUES (?, ?, ?)`, [
      updated.id,
      JSON.stringify(updated),
      updated.updatedAt,
    ]);
    this.persistAtomic();
    return updated;
  }

  bulkSaveAssets(assets: Asset[]): void {
    this.db.run('BEGIN TRANSACTION');
    try {
      const stmt = this.db.prepare(
        `INSERT OR REPLACE INTO assets (id, data, updated_at) VALUES (?, ?, ?)`
      );
      for (const a of assets) stmt.run([a.id, JSON.stringify(a), a.updatedAt]);
      stmt.free();
      this.db.run('COMMIT');
      this.hymnalItemIndex = null;
      this.persistAtomic();
    } catch (err) {
      this.db.run('ROLLBACK');
      throw err;
    }
  }

  deleteAsset(id: string): void {
    this.db.run(`DELETE FROM assets WHERE id = ?`, [id]);
    this.persistAtomic();
  }

  deleteAssetsByRoot(folderPath: string): Asset[] {
    const normTarget = path.resolve(folderPath).toLowerCase();
    const all = this.listAssets();
    const toRemove: string[] = [];
    const remaining: Asset[] = [];
    for (const a of all) {
      const normRoot = a.rootPath ? path.resolve(a.rootPath).toLowerCase() : null;
      if (normRoot && normRoot === normTarget) {
        toRemove.push(a.id);
      } else {
        remaining.push(a);
      }
    }
    if (toRemove.length > 0) {
      this.db.run('BEGIN TRANSACTION');
      try {
        const stmt = this.db.prepare(`DELETE FROM assets WHERE id = ?`);
        for (const id of toRemove) stmt.run([id]);
        stmt.free();
        this.db.run('COMMIT');
        this.persistAtomic();
      } catch (err) {
        this.db.run('ROLLBACK');
        throw err;
      }
    }
    return remaining;
  }

  // ---- HYMNAL & CANTOS COLLECTIONS + DIAGNOSTICS ----
  private repairDuplicateHymnalIds(
    collectionId: HymnalCollectionId,
    items: HymnalMediaItem[]
  ): { items: HymnalMediaItem[]; repaired: boolean } {
    const seen = new Set<string>();
    let hasDuplicate = false;
    for (const it of items) {
      if (seen.has(it.id)) {
        hasDuplicate = true;
        break;
      }
      seen.add(it.id);
    }
    if (!hasDuplicate) return { items, repaired: false };

    const fixed = items.map((it) => {
      const fullKey = path.resolve(it.rootPath, it.relativePath).toLowerCase();
      const digest = crypto.createHash('sha1').update(fullKey).digest('hex').slice(0, 20);
      return { ...it, id: `${collectionId}:${digest}` };
    });
    return { items: fixed, repaired: true };
  }

  listHymnalItems(collectionId?: HymnalCollectionId): HymnalMediaItem[] {
    if (collectionId) {
      const stmt = this.db.prepare(
        `SELECT data FROM hymnal_collections WHERE collection_id = ?`
      );
      stmt.bind([collectionId]);
      const rawItems = stmt.step() ? (JSON.parse(String(stmt.get()[0])) as HymnalMediaItem[]) : [];
      stmt.free();
      const { items, repaired } = this.repairDuplicateHymnalIds(collectionId, rawItems);
      if (repaired) {
        this.saveHymnalItems(collectionId, items);
      }
      return items;
    }
    const res = this.db.exec(`SELECT collection_id, data FROM hymnal_collections`);
    if (!res[0]) return [];
    const all: HymnalMediaItem[] = [];
    for (const r of res[0].values) {
      const colId = String(r[0]) as HymnalCollectionId;
      const rawItems = JSON.parse(String(r[1])) as HymnalMediaItem[];
      const { items, repaired } = this.repairDuplicateHymnalIds(colId, rawItems);
      if (repaired) {
        this.saveHymnalItems(colId, items);
      }
      all.push(...items);
    }
    return all;
  }

  getHymnalItem(itemId: string): HymnalMediaItem | undefined {
    if (!this.hymnalItemIndex) {
      const idx = new Map<string, HymnalMediaItem>();
      for (const item of this.listHymnalItems()) {
        idx.set(item.id, item);
      }
      this.hymnalItemIndex = idx;
    }
    return this.hymnalItemIndex.get(itemId);
  }

  saveHymnalItems(collectionId: HymnalCollectionId, items: HymnalMediaItem[]): HymnalMediaItem[] {
    this.db.run(`INSERT OR REPLACE INTO hymnal_collections (collection_id, data) VALUES (?, ?)`, [
      collectionId,
      JSON.stringify(items),
    ]);
    this.hymnalItemIndex = null;
    this.persistAtomic();
    return items;
  }

  getScanDiagnostics(): FolderScanDiagnostic[] {
    const raw = this.db.exec(`SELECT data FROM scan_diagnostics WHERE id = 1`)[0]?.values[0]?.[0];
    if (!raw || typeof raw !== 'string') return [];
    try {
      return JSON.parse(raw) as FolderScanDiagnostic[];
    } catch {
      return [];
    }
  }

  saveScanDiagnostics(diags: FolderScanDiagnostic[]): void {
    const existing = this.getScanDiagnostics().filter(
      (d) => !diags.some((n) => n.collectionId === d.collectionId && n.chosenPath === d.chosenPath)
    );
    const merged = [...diags, ...existing].slice(0, 30);
    this.db.run(`INSERT OR REPLACE INTO scan_diagnostics (id, data) VALUES (1, ?)`, [
      JSON.stringify(merged),
    ]);
    this.persistAtomic();
  }

  // ---- PROGRAMS ----
  listPrograms(): Program[] {
    const res = this.db.exec(`SELECT data FROM programs ORDER BY updated_at DESC`);
    if (!res[0]) return [];
    return res[0].values.map((r) => JSON.parse(String(r[0])) as Program);
  }

  getProgram(id: string): Program | null {
    const stmt = this.db.prepare(`SELECT data FROM programs WHERE id = ?`);
    stmt.bind([id]);
    const found = stmt.step() ? (JSON.parse(String(stmt.get()[0])) as Program) : null;
    stmt.free();
    return found;
  }

  saveProgram(program: Program): Program {
    const updated = { ...program, updatedAt: new Date().toISOString() };
    this.db.run(`INSERT OR REPLACE INTO programs (id, data, updated_at) VALUES (?, ?, ?)`, [
      updated.id,
      JSON.stringify(updated),
      updated.updatedAt,
    ]);
    this.persistAtomic();
    return updated;
  }

  deleteProgram(id: string): void {
    this.db.run(`DELETE FROM programs WHERE id = ?`, [id]);
    this.persistAtomic();
  }

  // ---- PLAYLISTS ----
  listPlaylists(): Playlist[] {
    const res = this.db.exec(`SELECT data FROM playlists ORDER BY updated_at DESC`);
    if (!res[0]) return [];
    return res[0].values.map((r) => JSON.parse(String(r[0])) as Playlist);
  }

  getPlaylist(id: string): Playlist | null {
    const stmt = this.db.prepare(`SELECT data FROM playlists WHERE id = ?`);
    stmt.bind([id]);
    const found = stmt.step() ? (JSON.parse(String(stmt.get()[0])) as Playlist) : null;
    stmt.free();
    return found;
  }

  savePlaylist(playlist: Playlist): Playlist {
    const updated = { ...playlist, updatedAt: new Date().toISOString() };
    this.db.run(`INSERT OR REPLACE INTO playlists (id, data, updated_at) VALUES (?, ?, ?)`, [
      updated.id,
      JSON.stringify(updated),
      updated.updatedAt,
    ]);
    this.persistAtomic();
    return updated;
  }

  deletePlaylist(id: string): void {
    this.db.run(`DELETE FROM playlists WHERE id = ?`, [id]);
    this.persistAtomic();
  }

  // ---- CANDIDATES ----
  listCandidates(eventId?: string): Candidate[] {
    if (eventId) {
      const stmt = this.db.prepare(`SELECT data FROM candidates WHERE event_id = ?`);
      stmt.bind([eventId]);
      const items: Candidate[] = [];
      while (stmt.step()) items.push(JSON.parse(String(stmt.get()[0])) as Candidate);
      stmt.free();
      return items;
    }
    const res = this.db.exec(`SELECT data FROM candidates`);
    if (!res[0]) return [];
    return res[0].values.map((r) => JSON.parse(String(r[0])) as Candidate);
  }

  saveCandidate(candidate: Candidate): Candidate {
    const updated = { ...candidate, updatedAt: new Date().toISOString() };
    this.db.run(
      `INSERT OR REPLACE INTO candidates (id, event_id, data, updated_at) VALUES (?, ?, ?, ?)`,
      [updated.id, updated.eventId, JSON.stringify(updated), updated.updatedAt]
    );
    this.persistAtomic();
    return updated;
  }

  bulkSaveCandidates(candidates: Candidate[]): Candidate[] {
    const now = new Date().toISOString();
    const saved: Candidate[] = [];
    this.db.run('BEGIN TRANSACTION');
    try {
      const stmt = this.db.prepare(
        `INSERT OR REPLACE INTO candidates (id, event_id, data, updated_at) VALUES (?, ?, ?, ?)`
      );
      for (const c of candidates) {
        const u = { ...c, updatedAt: now };
        stmt.run([u.id, u.eventId, JSON.stringify(u), now]);
        saved.push(u);
      }
      stmt.free();
      this.db.run('COMMIT');
      this.hymnalItemIndex = null;
      this.persistAtomic();
      return saved;
    } catch (err) {
      this.db.run('ROLLBACK');
      throw err;
    }
  }

  deleteCandidate(id: string): void {
    this.db.run(`DELETE FROM candidates WHERE id = ?`, [id]);
    this.persistAtomic();
  }

  deleteCandidatesForEvent(eventId: string): void {
    this.db.run(`DELETE FROM candidates WHERE event_id = ?`, [eventId]);
    this.persistAtomic();
  }

  // ---- SLIDES & BIBLE STYLES ----
  listSlides(): Slide[] {
    const res = this.db.exec(`SELECT data FROM slides ORDER BY updated_at DESC`);
    if (!res[0]) return [];
    return res[0].values.map((r) => JSON.parse(String(r[0])) as Slide);
  }

  saveSlide(slide: Slide): Slide {
    const updated = { ...slide, updatedAt: new Date().toISOString() };
    this.db.run(`INSERT OR REPLACE INTO slides (id, data, updated_at) VALUES (?, ?, ?)`, [
      updated.id,
      JSON.stringify(updated),
      updated.updatedAt,
    ]);
    this.persistAtomic();
    return updated;
  }

  deleteSlide(id: string): void {
    this.db.run(`DELETE FROM slides WHERE id = ?`, [id]);
    this.persistAtomic();
  }

  listBibleStyles(): BibleStyleConfig[] {
    const res = this.db.exec(`SELECT data FROM bible_styles`);
    if (!res[0]) return [DEFAULT_BIBLE_STYLE];
    return res[0].values.map((r) => JSON.parse(String(r[0])) as BibleStyleConfig);
  }

  /**
   * Resolves the authoritative active Bible style (with BG, font, colors & plate)
   * across desktop restarts AND the local Wi-Fi Mobile/iPad Remote Control.
   */
  getActiveBibleStyle(): BibleStyleConfig {
    const settings = this.getSettings();
    const styles = this.listBibleStyles();
    if (settings.activeBibleStyle) {
      return { ...DEFAULT_BIBLE_STYLE, ...settings.activeBibleStyle };
    }
    if (settings.activeBibleStyleId) {
      const byId = styles.find((s) => s.id === settings.activeBibleStyleId);
      if (byId) return { ...DEFAULT_BIBLE_STYLE, ...byId };
    }
    const firstCustom = styles.find((s) => s.id !== DEFAULT_BIBLE_STYLE.id);
    if (firstCustom) return { ...DEFAULT_BIBLE_STYLE, ...firstCustom };
    return styles[0] ? { ...DEFAULT_BIBLE_STYLE, ...styles[0] } : { ...DEFAULT_BIBLE_STYLE };
  }

  saveBibleStyle(style: BibleStyleConfig): BibleStyleConfig {
    this.db.run(`INSERT OR REPLACE INTO bible_styles (id, data) VALUES (?, ?)`, [
      style.id,
      JSON.stringify(style),
    ]);
    this.persistAtomic();
    return style;
  }

  deleteBibleStyle(id: string): void {
    this.db.run(`DELETE FROM bible_styles WHERE id = ?`, [id]);
    this.persistAtomic();
  }

  // ---- CUSTOM EDITABLE TEXT TEMPLATES (Ideales / Clubes / Manual UMSE copies) ----
  listCustomTemplates(): ManualTextSlideData[] {
    const res = this.db.exec(`SELECT data FROM custom_templates`);
    if (!res[0]) return [];
    return res[0].values.map((r) => JSON.parse(String(r[0])) as ManualTextSlideData);
  }

  saveCustomTemplate(tpl: ManualTextSlideData): ManualTextSlideData {
    const id = tpl.id || `tpl-custom-${Date.now()}`;
    const saved: ManualTextSlideData = { ...tpl, id };
    this.db.run(`INSERT OR REPLACE INTO custom_templates (id, data) VALUES (?, ?)`, [
      id,
      JSON.stringify(saved),
    ]);
    this.persistAtomic();
    return saved;
  }

  deleteCustomTemplate(id: string): void {
    this.db.run(`DELETE FROM custom_templates WHERE id = ?`, [id]);
    this.persistAtomic();
  }

  // ---- SONGS ----
  listSongs(): Song[] {
    const res = this.db.exec(`SELECT data FROM songs ORDER BY updated_at DESC`);
    if (!res[0]) return [];
    return res[0].values.map((r) => JSON.parse(String(r[0])) as Song);
  }

  saveSong(song: Song): Song {
    const updated = { ...song, updatedAt: new Date().toISOString() };
    this.db.run(`INSERT OR REPLACE INTO songs (id, data, updated_at) VALUES (?, ?, ?)`, [
      updated.id,
      JSON.stringify(updated),
      updated.updatedAt,
    ]);
    this.persistAtomic();
    return updated;
  }

  deleteSong(id: string): void {
    this.db.run(`DELETE FROM songs WHERE id = ?`, [id]);
    this.persistAtomic();
  }

  // ---- BIBLE (Offline Local Authorized Versions + Abbreviations + Chapter Navigation) ----
  listBibleVersions(): BibleVersion[] {
    const res = this.db.exec(`SELECT data FROM bible_versions`);
    if (!res[0]) return [];
    return res[0].values.map((r) => JSON.parse(String(r[0])) as BibleVersion);
  }

  importBibleVersion(version: BibleVersion, verses: BibleVerse[]): BibleVersion {
    this.db.run('BEGIN TRANSACTION');
    try {
      this.db.run(`DELETE FROM bible_verses WHERE version_id = ?`, [version.id]);
      this.db.run(`INSERT OR REPLACE INTO bible_versions (id, data) VALUES (?, ?)`, [
        version.id,
        JSON.stringify({ ...version, verseCount: verses.length }),
      ]);
      const stmt = this.db.prepare(
        `INSERT INTO bible_verses (version_id, book, book_norm, chapter, verse, text, text_norm) VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      for (const v of verses) {
        stmt.run([
          version.id,
          v.book,
          normalizeSearchText(v.book),
          v.chapter,
          v.verse,
          v.text,
          normalizeSearchText(v.text),
        ]);
      }
      stmt.free();
      this.db.run('COMMIT');
      this.hymnalItemIndex = null;
      this.persistAtomic();
      return { ...version, verseCount: verses.length };
    } catch (err) {
      this.db.run('ROLLBACK');
      throw err;
    }
  }

  deleteBibleVersion(id: string): void {
    this.db.run('BEGIN TRANSACTION');
    try {
      this.db.run(`DELETE FROM bible_verses WHERE version_id = ?`, [id]);
      this.db.run(`DELETE FROM bible_versions WHERE id = ?`, [id]);
      this.db.run('COMMIT');
      this.hymnalItemIndex = null;
      this.persistAtomic();
    } catch (err) {
      this.db.run('ROLLBACK');
      throw err;
    }
  }

  getBibleBooks(versionId: string): string[] {
    const stmt = this.db.prepare(
      `SELECT DISTINCT book FROM bible_verses WHERE version_id = ? ORDER BY id ASC`
    );
    stmt.bind([versionId]);
    const books: string[] = [];
    while (stmt.step()) books.push(String(stmt.get()[0]));
    stmt.free();
    return books;
  }

  getBibleChapters(versionId: string, book: string): number[] {
    const stmt = this.db.prepare(
      `SELECT DISTINCT chapter FROM bible_verses WHERE version_id = ? AND book_norm = ? ORDER BY chapter ASC`
    );
    stmt.bind([versionId, normalizeSearchText(book)]);
    const chs: number[] = [];
    while (stmt.step()) chs.push(Number(stmt.get()[0]));
    stmt.free();
    return chs;
  }

  getBibleChapter(versionId: string, book: string, chapter: number): BibleVerse[] {
    const stmt = this.db.prepare(
      `SELECT book, chapter, verse, text FROM bible_verses WHERE version_id = ? AND book_norm = ? AND chapter = ? ORDER BY verse ASC`
    );
    stmt.bind([versionId, normalizeSearchText(book), chapter]);
    const verses: BibleVerse[] = [];
    while (stmt.step()) {
      const r = stmt.get();
      verses.push({ book: String(r[0]), chapter: Number(r[1]), verse: Number(r[2]), text: String(r[3]) });
    }
    stmt.free();
    return verses;
  }

  searchBibleVerses(versionId: string, query: string, limit = 50): BibleVerse[] {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const parsedRef = parseBibleReferenceQuery(trimmed);
    if (parsedRef) {
      const qBook = canonicalizeBibleBookName(parsedRef.rawBook);
      const installedBooks = this.getBibleBooks(versionId);
      const scored = installedBooks.map((book) => ({
        book,
        ...canonicalizeBibleBookName(book),
      }));

      // Tier 1: Exact canonical match (e.g. "juan" -> "Juan" or "San Juan", NEVER "1 Juan"!)
      let matchedBooks = scored
        .filter((b) => b.canonical === qBook.canonical)
        .map((b) => b.book);

      // Tier 2: Exact prefix match preserving numeric prefix (e.g. "rom" -> "Romanos", "1 cor" -> "1 Corintios")
      if (matchedBooks.length === 0) {
        matchedBooks = scored
          .filter(
            (b) =>
              b.numPrefix === qBook.numPrefix &&
              (b.core.startsWith(qBook.core) || qBook.core.startsWith(b.core))
          )
          .map((b) => b.book);
      }

      // Tier 3: Substring match preserving numeric prefix (e.g. "cantares" inside "Cantar de los Cantares")
      if (matchedBooks.length === 0 && qBook.core.length >= 3) {
        matchedBooks = scored
          .filter(
            (b) => b.numPrefix === qBook.numPrefix && b.core.includes(qBook.core)
          )
          .map((b) => b.book);
      }

      if (matchedBooks.length > 0) {
        const placeholders = matchedBooks.map(() => '?').join(', ');
        let sql = `SELECT book, chapter, verse, text FROM bible_verses WHERE version_id = ? AND book IN (${placeholders}) AND chapter = ?`;
        const params: (string | number)[] = [versionId, ...matchedBooks, parsedRef.chapter];
        if (parsedRef.startVerse !== null && parsedRef.endVerse !== null) {
          sql += ` AND verse >= ? AND verse <= ?`;
          params.push(parsedRef.startVerse, parsedRef.endVerse);
        }
        sql += ` ORDER BY id ASC LIMIT ?`;
        params.push(limit);

        const stmt = this.db.prepare(sql);
        stmt.bind(params);
        const out: BibleVerse[] = [];
        while (stmt.step()) {
          const r = stmt.get();
          out.push({ book: String(r[0]), chapter: Number(r[1]), verse: Number(r[2]), text: String(r[3]) });
        }
        stmt.free();
        if (out.length > 0) return out;
      }
    }

    const stmt = this.db.prepare(
      `SELECT book, chapter, verse, text FROM bible_verses WHERE version_id = ? AND text_norm LIKE ? LIMIT ?`
    );
    stmt.bind([versionId, `%${normalizeSearchText(trimmed)}%`, limit]);
    const out: BibleVerse[] = [];
    while (stmt.step()) {
      const r = stmt.get();
      out.push({ book: String(r[0]), chapter: Number(r[1]), verse: Number(r[2]), text: String(r[3]) });
    }
    stmt.free();
    return out;
  }

  // ---- BACKUP & RESTORE ----
  exportJsonBackup() {
    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      appId: 'mx.japroyecciones.lab',
      exportedAt: new Date().toISOString(),
      settings: this.getSettings(),
      assets: this.listAssets(),
      programs: this.listPrograms(),
      playlists: this.listPlaylists(),
      candidates: this.listCandidates(),
      slides: this.listSlides(),
      bibleStyles: this.listBibleStyles(),
      customTemplates: this.listCustomTemplates(),
      songs: this.listSongs(),
      hymnalCollections: {
        himnario: this.listHymnalItems('himnario'),
        'cantos-juveniles': this.listHymnalItems('cantos-juveniles'),
      },
    };
  }

  restoreJsonBackup(payload: unknown): { ok: boolean; message: string } {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, message: 'Archivo de respaldo inválido.' };
    }
    const p = payload as Record<string, unknown>;
    if (typeof p.schemaVersion !== 'number' || !Array.isArray(p.assets) || !Array.isArray(p.programs)) {
      return { ok: false, message: 'Estructura de respaldo incompatible.' };
    }

    this.db.run('BEGIN TRANSACTION');
    try {
      if (p.settings && typeof p.settings === 'object') {
        const currentSettings = this.getSettings();
        const incoming = p.settings as Partial<Settings>;
        // Preserve this machine's local managedMediaRoot so restoring from another PC never breaks media paths
        const merged: Settings = {
          ...currentSettings,
          ...incoming,
          managedMediaRoot: currentSettings.managedMediaRoot,
        };
        this.db.run(`INSERT OR REPLACE INTO settings (id, data) VALUES (1, ?)`, [
          JSON.stringify(merged),
        ]);
      }

      const replaceTable = (table: string, rows: unknown[], extraCol?: (r: Record<string, unknown>) => unknown) => {
        this.db.run(`DELETE FROM ${table}`);
        for (const item of rows) {
          const rec = item as Record<string, unknown>;
          if (!rec?.id) continue;
          if (extraCol) {
            this.db.run(
              `INSERT INTO ${table} (id, event_id, data, updated_at) VALUES (?, ?, ?, ?)`,
              [String(rec.id), String(extraCol(rec)), JSON.stringify(rec), String(rec.updatedAt || new Date().toISOString())]
            );
          } else if (table === 'bible_styles' || table === 'custom_templates') {
            this.db.run(`INSERT INTO ${table} (id, data) VALUES (?, ?)`, [String(rec.id), JSON.stringify(rec)]);
          } else {
            this.db.run(`INSERT INTO ${table} (id, data, updated_at) VALUES (?, ?, ?)`, [
              String(rec.id),
              JSON.stringify(rec),
              String(rec.updatedAt || new Date().toISOString()),
            ]);
          }
        }
      };

      replaceTable('assets', p.assets);
      replaceTable('programs', p.programs);
      if (Array.isArray(p.playlists)) replaceTable('playlists', p.playlists);
      if (Array.isArray(p.candidates)) replaceTable('candidates', p.candidates, (r) => r.eventId || 'evento-general');
      if (Array.isArray(p.slides)) replaceTable('slides', p.slides);
      if (Array.isArray(p.bibleStyles)) replaceTable('bible_styles', p.bibleStyles);
      if (Array.isArray(p.customTemplates)) replaceTable('custom_templates', p.customTemplates);
      if (Array.isArray(p.songs)) replaceTable('songs', p.songs);
      if (p.hymnalCollections && typeof p.hymnalCollections === 'object') {
        const hc = p.hymnalCollections as Record<string, unknown>;
        for (const colId of ['himnario', 'cantos-juveniles'] as const) {
          if (Array.isArray(hc[colId])) {
            this.db.run(
              `INSERT OR REPLACE INTO hymnal_collections (collection_id, data) VALUES (?, ?)`,
              [colId, JSON.stringify(hc[colId])]
            );
          }
        }
      }

      this.db.run('COMMIT');
      this.hymnalItemIndex = null;
      this.persistAtomic();
      return { ok: true, message: 'Respaldo restaurado correctamente.' };
    } catch (err) {
      this.db.run('ROLLBACK');
      return { ok: false, message: `Error al restaurar respaldo: ${(err as Error).message}` };
    }
  }
}
