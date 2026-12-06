// =============================================================================
// JA PROYECCIONES LAB — Local Bible File Parser (JSON, FreeShow .fsb, CSV)
// Supports:
//  1) FreeShow .fsb 2-element tuple: ["id", { name, metadata, books: [...] }]
//  2) Nested JSON object: { name, abbreviation, metadata?, books: [...] }
//  3) Flat JSON array or { verses: [...] }
//  4) CSV: book,chapter,verse,text
// =============================================================================

import type { BibleVerse, BibleVersion } from './types';
import { generateId } from './utils';

export interface ParsedBibleImport {
  version: BibleVersion;
  verses: BibleVerse[];
}

function unwrapBibleRoot(parsed: unknown): {
  tupleId?: string;
  rootObj?: Record<string, unknown>;
  flatArray?: unknown[];
} {
  // FreeShow .fsb format: ["bible-id", { name, metadata, books: [...] }]
  if (
    Array.isArray(parsed) &&
    parsed.length >= 2 &&
    typeof parsed[0] === 'string' &&
    parsed[1] !== null &&
    typeof parsed[1] === 'object' &&
    !Array.isArray(parsed[1])
  ) {
    return {
      tupleId: parsed[0],
      rootObj: parsed[1] as Record<string, unknown>,
    };
  }

  // Some exports wrap the Bible object as a 1-element array [{ books: [...] }]
  if (
    Array.isArray(parsed) &&
    parsed.length === 1 &&
    parsed[0] !== null &&
    typeof parsed[0] === 'object' &&
    Array.isArray((parsed[0] as Record<string, unknown>).books)
  ) {
    return {
      rootObj: parsed[0] as Record<string, unknown>,
    };
  }

  if (Array.isArray(parsed)) {
    return { flatArray: parsed };
  }

  if (parsed && typeof parsed === 'object') {
    return { rootObj: parsed as Record<string, unknown> };
  }

  return {};
}

export function parseBibleContent(rawInput: string, fileName: string): ParsedBibleImport {
  const raw = rawInput.replace(/^\uFEFF/, '');
  const dotIdx = fileName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? fileName.slice(dotIdx).toLowerCase() : '';
  const baseName = dotIdx >= 0 ? fileName.slice(0, dotIdx) : fileName;
  const now = new Date().toISOString();

  if (ext === '.json' || ext === '.fsb') {
    const parsed: unknown = JSON.parse(raw);
    const { rootObj, flatArray } = unwrapBibleRoot(parsed);
    const verses: BibleVerse[] = [];

    if (rootObj && Array.isArray(rootObj.books)) {
      for (const bk of rootObj.books as Record<string, unknown>[]) {
        const bookName = String(bk.name ?? bk.book ?? '').trim();
        const chapters = Array.isArray(bk.chapters)
          ? (bk.chapters as Record<string, unknown>[])
          : [];
        for (const ch of chapters) {
          const chNum = Number(ch.number ?? ch.chapter ?? 0);
          const vs = Array.isArray(ch.verses) ? (ch.verses as Record<string, unknown>[]) : [];
          for (const v of vs) {
            const vNum = Number(v.number ?? v.verse ?? 0);
            const txt = String(v.text ?? v.value ?? v.texto ?? '').trim();
            if (bookName && chNum > 0 && vNum > 0 && txt) {
              verses.push({ book: bookName, chapter: chNum, verse: vNum, text: txt });
            }
          }
        }
      }
    } else {
      const rawVerses =
        flatArray ??
        (rootObj && Array.isArray(rootObj.verses) ? (rootObj.verses as unknown[]) : []);
      for (const item of rawVerses) {
        if (item && typeof item === 'object') {
          const v = item as Record<string, unknown>;
          const book = String(v.book ?? v.libro ?? '').trim();
          const chapter = Number(v.chapter ?? v.capitulo ?? 0);
          const verse = Number(v.verse ?? v.versiculo ?? 0);
          const text = String(v.text ?? v.value ?? v.texto ?? '').trim();
          if (book && chapter > 0 && verse > 0 && text) {
            verses.push({ book, chapter, verse, text });
          }
        }
      }
    }

    const metadata =
      rootObj && rootObj.metadata && typeof rootObj.metadata === 'object'
        ? (rootObj.metadata as Record<string, unknown>)
        : {};

    const inferredAbbr =
      rootObj?.abbreviation ??
      metadata.translation ??
      metadata.abbreviation ??
      baseName.split('_')[0]?.slice(0, 12) ??
      baseName.slice(0, 10);

    const inferredName = rootObj?.name ?? metadata.title ?? baseName;
    const inferredCopyright =
      rootObj?.copyrightNotice ??
      rootObj?.copyright ??
      metadata.copyright ??
      'Versión local importada por el usuario.';

    return {
      version: {
        id: generateId('bible'),
        name: String(inferredName).trim() || baseName,
        abbreviation: String(inferredAbbr).trim().toUpperCase() || baseName.slice(0, 10).toUpperCase(),
        copyrightNotice: String(inferredCopyright),
        source: fileName,
        verseCount: verses.length,
        importedAt: now,
      },
      verses,
    };
  }

  // CSV: book,chapter,verse,text
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const verses: BibleVerse[] = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i]
      .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
      .map((p) => p.replace(/^"|"$/g, '').trim());
    if (parts.length >= 4) {
      const book = parts[0];
      const chapter = Number(parts[1]);
      const verse = Number(parts[2]);
      const text = parts.slice(3).join(', ');
      if (book && chapter > 0 && verse > 0 && text) {
        verses.push({ book, chapter, verse, text });
      }
    }
  }

  return {
    version: {
      id: generateId('bible'),
      name: baseName,
      abbreviation: baseName.slice(0, 10).toUpperCase(),
      copyrightNotice: 'Versión local importada (CSV).',
      source: fileName,
      verseCount: verses.length,
      importedAt: now,
    },
    verses,
  };
}
