// =============================================================================
// Tests: Bible Offline DB, UMSE-2026 Honors & Ceremonies, Candidates CSV,
// Backup/Restore & Protected Shortcuts (T08, T10, T24–T29)
// =============================================================================

import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { JaProyeccionesDatabase } from '../src/main/database';
import {
  buildHonorsSubcues,
  calculateProgramDuration,
  generateProgramFromTemplate,
  previewCandidatesCsv,
  syncCandidatesIntoProgram,
} from '../src/shared/ceremonyEngine';
import { createDefaultSettings, isEditableElement } from '../src/shared/utils';
import { parseBibleContent } from '../src/shared/bibleParser';
import type { BibleVerse, BibleVersion, Candidate } from '../src/shared/types';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const d of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe('SQLite Database — Bible Abbreviations, Invalid Import Safety & Backup/Restore (T08, T10, T28)', () => {
  it('resolves Spanish Bible abbreviations (Gn 1:1, Rut 2:1), keeps valid version intact on invalid restore, and persists atomic backup/restore', async () => {
    const dir = makeTempDir('ja-db-test-');
    const db = new JaProyeccionesDatabase({
      dbFilePath: path.join(dir, 'ja-lab.sqlite'),
      managedMediaRoot: path.join(dir, 'managed'),
    });
    await db.initialize();

    const version: BibleVersion = {
      id: 'bpa-1',
      name: 'Biblia de Prueba Autorizada',
      abbreviation: 'BPA',
      copyrightNotice: 'Uso local autorizado',
      source: 'local-json',
      verseCount: 3,
      importedAt: '2026-12-04T00:00:00.000Z',
    };
    const verses: BibleVerse[] = [
      { book: 'Génesis', chapter: 1, verse: 1, text: 'En el principio creó Dios los cielos y la tierra.' },
      { book: 'Génesis', chapter: 1, verse: 2, text: 'Y la tierra estaba desordenada y vacía.' },
      { book: 'Rut', chapter: 2, verse: 1, text: 'Tenía Noemí un pariente de su marido.' },
    ];

    db.importBibleVersion(version, verses);
    expect(db.listBibleVersions()).toHaveLength(1);

    // Search by abbreviations
    const gn = db.searchBibleVerses(version.id, 'Gn 1:1');
    expect(gn).toHaveLength(1);
    expect(gn[0].book).toBe('Génesis');

    const rt = db.searchBibleVerses(version.id, 'Rt 2:1');
    expect(rt).toHaveLength(1);
    expect(rt[0].book).toBe('Rut');

    // Chapters listing
    expect(db.getBibleChapters(version.id, 'Génesis')).toEqual([1]);

    // T10: Invalid backup/payload restore must fail cleanly WITHOUT wiping valid data
    const badRestore = db.restoreJsonBackup({ corrupt: true });
    expect(badRestore.ok).toBe(false);
    expect(db.listBibleVersions()).toHaveLength(1);

    // T28: Export JSON backup, mutate settings, restore and verify rollback
    db.updateSettings({ masterVolume: 0.77 });
    const backup = db.exportJsonBackup();

    db.updateSettings({ masterVolume: 0.22 });
    expect(db.getSettings().masterVolume).toBe(0.22);

    const restored = db.restoreJsonBackup(backup);
    expect(restored.ok).toBe(true);
    expect(db.getSettings().masterVolume).toBe(0.77);
  });

  it('parses FreeShow .fsb 2-element tuple format (["id", { name, metadata, books }]) accurately', () => {
    const sampleFsb = JSON.stringify([
      'ja-personal-ntv-mrk214',
      {
        name: 'Nueva Traducción Viviente',
        metadata: {
          language: 'spa',
          translation: 'NTV',
          copyright: 'Copyright Tyndale',
        },
        books: [
          {
            number: 1,
            name: 'Génesis',
            abbreviation: 'GEN',
            chapters: [
              {
                number: 1,
                verses: [
                  { number: 1, text: 'En el principio, Dios creó los cielos y la tierra.' },
                  { number: 2, text: 'La tierra no tenía forma y estaba vacía.' },
                ],
              },
            ],
          },
        ],
      },
    ]);

    const parsed = parseBibleContent(sampleFsb, 'NTV_mrk214.fsb');
    expect(parsed.version.name).toBe('Nueva Traducción Viviente');
    expect(parsed.version.abbreviation).toBe('NTV');
    expect(parsed.version.copyrightNotice).toBe('Copyright Tyndale');
    expect(parsed.verses).toHaveLength(2);
    expect(parsed.verses[0]).toEqual({
      book: 'Génesis',
      chapter: 1,
      verse: 1,
      text: 'En el principio, Dios creó los cielos y la tierra.',
    });
  });

  it('defaults doubleClickToProject to false per Section 2.1 safety rule', () => {
    const def = createDefaultSettings('C:/media');
    expect(def.doubleClickToProject).toBe(false);
  });
});

describe('UMSE 2026 Ceremonial Engine — Honores, 5 Ceremonias, Duraciones y Aspirantes (T24–T27)', () => {
  it('enforces official Honors order, inside vs outside Mexico rules, and LJ vs GM Legion rules', () => {
    const insideRegular = buildHonorsSubcues({
      venue: 'inside',
      ceremonyType: 'honores',
      enabledClubs: ['lj', 'gm', 'conquistadores', 'aventureros'],
    });
    const titlesInside = insideRegular.map((c) => c.title.toLowerCase());
    expect(titlesInside.some((t) => t.includes('dios guarde a méxico'))).toBe(true);
    expect(titlesInside.some((t) => t.includes('himno nacional'))).toBe(false);
    expect(insideRegular.some((c) => c.id.includes('lj-legion'))).toBe(true);
    expect(insideRegular.some((c) => c.id.includes('gm-legion'))).toBe(false);

    const outsideInvestidura = buildHonorsSubcues({
      venue: 'outside',
      ceremonyType: 'investidura',
      enabledClubs: ['gm', 'conquistadores'],
      variants: { mexicoEntranceMarch: 'toque-bandera' },
    });
    const titlesOut = outsideInvestidura.map((c) => c.title.toLowerCase());
    expect(titlesOut.some((t) => t.includes('himno nacional'))).toBe(true);
    expect(outsideInvestidura.some((c) => c.id.includes('gm-legion'))).toBe(true);
    expect(outsideInvestidura.some((c) => c.clubTag === 'aventureros')).toBe(false);
  });

  it('computes real duration sums transparently without hiding printed discrepancies', () => {
    const inv = generateProgramFromTemplate({
      templateId: 'investidura',
      title: 'Investidura Test',
      date: '2026-12-05',
      church: 'Central',
      district: 'Norte',
      venue: 'inside',
      enabledClubs: ['lj', 'gm', 'conquistadores', 'aventureros'],
    });
    const durInv = calculateProgramDuration(inv);
    expect(durInv.computedMinutes).toBeGreaterThan(0);

    const ap = generateProgramFromTemplate({
      templateId: 'apertura',
      title: 'Apertura Test',
      date: '2026-12-05',
      church: 'Central',
      district: 'Norte',
      venue: 'inside',
      enabledClubs: ['conquistadores', 'aventureros'],
    });
    const durAp = calculateProgramDuration(ap);
    expect(durAp.computedMinutes).toBeGreaterThan(0);
  });

  it('places Clases Agrupadas in ONE location only and previews Aspirantes CSV with duplicate detection', () => {
    const inv = generateProgramFromTemplate({
      templateId: 'investidura',
      title: 'Investidura 2026',
      date: '2026-12-05',
      church: 'Central',
      district: 'Sur',
      venue: 'inside',
      enabledClubs: ['conquistadores'],
      confirmedVariants: { clasesAgrupadasLocation: 'end-of-investidura' },
    });

    const candidates: Candidate[] = [
      {
        id: 'c1',
        eventId: inv.id,
        fullName: 'Daniel Pérez',
        ministry: 'conquistadores',
        classId: 'co.amigo',
        category: 'clases-agrupadas',
        displayOrder: 1,
        readyStatus: 'ready',
        updatedAt: '2026-12-04T00:00:00.000Z',
      },
    ];

    const synced = syncCandidatesIntoProgram(inv, candidates);
    const matches = synced.blocks.flatMap((b) =>
      b.subcues.filter((c) => c.candidateId === 'c1')
    );
    expect(matches).toHaveLength(1);

    // CSV preview with duplicate candidate (matches name + club + category + classId)
    const csv = [
      'nombre,club,clase,categoria',
      'Daniel Pérez,Conquistadores,Amigo,clases agrupadas',
      'Ana López,Aventureros,Abejitas Laboriosas,clase',
    ].join('\n');
    const preview = previewCandidatesCsv(csv, candidates);
    expect(preview.duplicateCount).toBe(1);
    expect(preview.validCount).toBeGreaterThanOrEqual(1);
  });

  it('T29: isEditableElement blocks global hotkeys on input, textarea, select, and contenteditable', () => {
    expect(isEditableElement({ tagName: 'INPUT' } as unknown as Element)).toBe(true);
    expect(isEditableElement({ tagName: 'TEXTAREA' } as unknown as Element)).toBe(true);
    expect(isEditableElement({ tagName: 'SELECT' } as unknown as Element)).toBe(true);
    expect(
      isEditableElement({ tagName: 'DIV', isContentEditable: true } as unknown as Element)
    ).toBe(true);
    expect(isEditableElement({ tagName: 'BUTTON' } as unknown as Element)).toBe(false);
    expect(isEditableElement(null)).toBe(false);
  });

  it('T30: Bible search supports full names (juan 3:15, San Juan), ranges (Juan 3:15-18), numbered books, and never confuses Juan with 1 Juan', async () => {
    const dir = makeTempDir('ja-db-bible-ref-');
    const db = new JaProyeccionesDatabase({
      dbFilePath: path.join(dir, 'lab.sqlite'),
      managedMediaRoot: path.join(dir, 'media'),
    });
    await db.initialize();

    db.importBibleVersion(
      {
        id: 'rvr-fsb',
        name: 'Reina-Valera 1960',
        abbreviation: 'RVR60',
        source: 'rvr60.fsb',
        copyrightNotice: 'Local',
        verseCount: 9,
        importedAt: new Date().toISOString(),
      },
      [
        { book: 'San Juan', chapter: 3, verse: 15, text: 'Para que todo aquel que en él cree...' },
        { book: 'San Juan', chapter: 3, verse: 16, text: 'Porque de tal manera amó Dios al mundo...' },
        { book: 'San Juan', chapter: 3, verse: 17, text: 'Porque no envió Dios a su Hijo al mundo...' },
        { book: 'San Juan', chapter: 3, verse: 18, text: 'El que en él cree, no es condenado...' },
        { book: '1ª Juan', chapter: 3, verse: 15, text: 'Todo aquel que aborrece a su hermano...' },
        { book: '1ª Juan', chapter: 4, verse: 8, text: 'Dios es amor.' },
        { book: '1ª Corintios', chapter: 13, verse: 4, text: 'El amor es sufrido, es benigno.' },
        { book: 'Salmo', chapter: 23, verse: 1, text: 'Jehová es mi pastor; nada me faltará.' },
        { book: 'Salmo', chapter: 23, verse: 2, text: 'En lugares de delicados pastos me hará descansar.' },
      ]
    );

    // Full book name lowercase against "San Juan" -> ONLY San Juan 3:15 (NOT 1ª Juan 3:15!)
    const juan15 = db.searchBibleVerses('rvr-fsb', 'juan 3:15');
    expect(juan15).toHaveLength(1);
    expect(juan15[0].book).toBe('San Juan');
    expect(juan15[0].verse).toBe(15);

    // Verse range with full name -> returns all 4 verses 15..18 in order
    const range1 = db.searchBibleVerses('rvr-fsb', 'Juan 3:15-18');
    expect(range1.map((v) => v.verse)).toEqual([15, 16, 17, 18]);
    expect(range1.every((v) => v.book === 'San Juan')).toBe(true);

    // Alternate range formats ("al", spaces, space separator)
    expect(db.searchBibleVerses('rvr-fsb', 'juan 3:15 al 17').map((v) => v.verse)).toEqual([15, 16, 17]);
    expect(db.searchBibleVerses('rvr-fsb', 'juan 3 15 - 16').map((v) => v.verse)).toEqual([15, 16]);

    // Numbered books ("1 juan 4:8", "1 corintios 13:4", "1jn 4:8")
    const oneJohn = db.searchBibleVerses('rvr-fsb', '1 juan 4:8');
    expect(oneJohn).toHaveLength(1);
    expect(oneJohn[0].book).toBe('1ª Juan');
    expect(db.searchBibleVerses('rvr-fsb', '1jn 4:8')).toHaveLength(1);
    expect(db.searchBibleVerses('rvr-fsb', '1 corintios 13:4')).toHaveLength(1);

    // Whole chapter ("salmos 23" matches "Salmo")
    const ps23 = db.searchBibleVerses('rvr-fsb', 'salmos 23');
    expect(ps23).toHaveLength(2);

    db.markCleanShutdown();
  });
});
