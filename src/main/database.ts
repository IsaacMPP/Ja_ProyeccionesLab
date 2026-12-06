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

// Common Spanish Bible book abbreviations (Section 5: Gn 1:1, Ex, Sal, Mt, Jn, Ap, etc.)
const BOOK_ABBREVS: Record<string, string> = {
  gn: 'genesis',
  gen: 'genesis',
  ex: 'exodo',
  lv: 'levitico',
  nm: 'numeros',
  dt: 'deuteronomio',
  jos: 'josue',
  jue: 'jueces',
  rt: 'rut',
  is: 'isaias',
  isa: 'isaias',
  jer: 'jeremias',
  ez: 'ezequiel',
  dn: 'daniel',
  sal: 'salmos',
  pr: 'proverbios',
  prov: 'proverbios',
  mt: 'mateo',
  mr: 'marcos',
  mc: 'marcos',
  lc: 'lucas',
  jn: 'juan',
  hch: 'hechos',
  ro: 'romanos',
  rom: 'romanos',
  ef: 'efesios',
  fil: 'filipenses',
  col: 'colosenses',
  heb: 'hebreos',
  stg: 'santiago',
  ap: 'apocalipsis',
  apoc: 'apocalipsis',
};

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
      } catch {
        fs.copyFileSync(this.dbFilePath, `${this.dbFilePath}.corrupt.${Date.now()}`);
        this.db = new SQL.Database();
      }
    } else {
      this.db = new SQL.Database();
    }

    this.runMigrations();
    this.seedDefaultsIfEmpty();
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

  persistAtomic(): void {
    if (this.batchDepth > 0) return;
    const data = this.db.export();
    const tmp = `${this.dbFilePath}.tmp`;
    fs.writeFileSync(tmp, Buffer.from(data));
    fs.renameSync(tmp, this.dbFilePath);
  }

  async persistAtomicAsync(): Promise<void> {
    const data = this.db.export();
    const tmp = `${this.dbFilePath}.tmp`;
    await fs.promises.writeFile(tmp, Buffer.from(data));
    await fs.promises.rename(tmp, this.dbFilePath);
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

  saveHymnalItems(collectionId: HymnalCollectionId, items: HymnalMediaItem[]): HymnalMediaItem[] {
    this.db.run(`INSERT OR REPLACE INTO hymnal_collections (collection_id, data) VALUES (?, ?)`, [
      collectionId,
      JSON.stringify(items),
    ]);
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

    const refMatch = trimmed.match(
      /^([1-3]?\s*[a-zA-ZáéíóúÁÉÍÓÚñÑ.]+(?:\s+[a-zA-ZáéíóúÁÉÍÓÚñÑ]+)?)\s+(\d+)(?::(\d+)(?:-(\d+))?)?$/
    );
    if (refMatch) {
      const rawBook = normalizeSearchText(refMatch[1]).replace(/\./g, '');
      const bookNorm = BOOK_ABBREVS[rawBook] ?? rawBook;
      const chapter = Number(refMatch[2]);
      const startVerse = refMatch[3] ? Number(refMatch[3]) : null;
      const endVerse = refMatch[4] ? Number(refMatch[4]) : startVerse;

      let sql = `SELECT book, chapter, verse, text FROM bible_verses WHERE version_id = ? AND book_norm LIKE ? AND chapter = ?`;
      const params: (string | number)[] = [versionId, `${bookNorm}%`, chapter];
      if (startVerse !== null && endVerse !== null) {
        sql += ` AND verse >= ? AND verse <= ?`;
        params.push(startVerse, endVerse);
      }
      sql += ` ORDER BY verse ASC LIMIT ?`;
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
      songs: this.listSongs(),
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
        const merged = { ...this.getSettings(), ...(p.settings as Partial<Settings>) };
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
          } else if (table === 'bible_styles') {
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
      if (Array.isArray(p.songs)) replaceTable('songs', p.songs);

      this.db.run('COMMIT');
      this.persistAtomic();
      return { ok: true, message: 'Respaldo restaurado correctamente.' };
    } catch (err) {
      this.db.run('ROLLBACK');
      return { ok: false, message: `Error al restaurar respaldo: ${(err as Error).message}` };
    }
  }
}
