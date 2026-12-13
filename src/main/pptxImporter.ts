// =============================================================================
// JA PROYECCIONES LAB — Offline PowerPoint Importer (.pptx / .ppt / .ppsx / .odp)
// 1) High-fidelity path: Microsoft PowerPoint COM (Windows) or LibreOffice headless -> PDF
//    (100% typographic/layout fidelity, cached by SHA-256 so it never duplicates or reconverts)
// 2) Zero-dependency fallback: Pure Node.js ZIP + OpenXML (.pptx) extractor -> 16:9 Slides
//    (works on ANY Windows PC even without Microsoft Office or LibreOffice installed!)
// =============================================================================

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import type { Asset, Slide, SlideElement } from '../shared/types';
import { detectMediaTypeFromExtension, generateId } from '../shared/utils';
import { computeFileSha256 } from './assetDedupe';

export interface PptxImportResult {
  mode: 'pdf-converted' | 'native-slides' | 'reused-pdf';
  engine: 'powerpoint-com' | 'libreoffice' | 'native-openxml' | 'cache';
  pdfAsset?: Asset;
  slides?: Slide[];
  embeddedAssets?: Asset[];
  slideCount: number;
  note: string;
}

const EXEC_TIMEOUT_MS = 90_000;

function runExecFile(
  file: string,
  args: string[],
  timeout = EXEC_TIMEOUT_MS
): Promise<{ ok: boolean; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    execFile(file, args, { timeout, windowsHide: true }, (err, stdout, stderr) => {
      resolve({
        ok: !err,
        stdout: String(stdout ?? ''),
        stderr: String(stderr ?? (err ? err.message : '')),
      });
    });
  });
}

function findLibreOfficeBinary(): string | null {
  const candidates =
    process.platform === 'darwin'
      ? [
          '/Applications/LibreOffice.app/Contents/MacOS/soffice',
          '/opt/homebrew/bin/soffice',
          '/usr/local/bin/soffice',
        ]
      : process.platform === 'win32'
        ? [
            'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
            'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
          ]
        : ['/usr/bin/soffice', '/usr/local/bin/soffice', '/snap/bin/libreoffice'];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

/**
 * Attempts 100%-fidelity PDF conversion via installed Microsoft PowerPoint (Windows COM).
 * Uses PowerShell with -NoProfile and strictly sanitized literal paths.
 */
async function convertViaPowerPointCom(
  inputPath: string,
  outputPdfPath: string
): Promise<boolean> {
  if (process.platform !== 'win32') return false;
  const escIn = inputPath.replace(/'/g, "''");
  const escOut = outputPdfPath.replace(/'/g, "''");
  const script = `
$ErrorActionPreference = 'Stop'
$hadPpt = @(Get-Process -Name POWERPNT -ErrorAction SilentlyContinue).Count -gt 0
$ppt = $null
$pres = $null
try {
  $ppt = New-Object -ComObject PowerPoint.Application
  $pres = $ppt.Presentations.Open('${escIn}', [Microsoft.Office.Core.MsoTriState]::msoTrue, [Microsoft.Office.Core.MsoTriState]::msoFalse, [Microsoft.Office.Core.MsoTriState]::msoFalse)
  $pres.SaveAs('${escOut}', 32)
} finally {
  if ($pres -ne $null) { try { $pres.Close() } catch {} }
  if ($ppt -ne $null -and -not $hadPpt) {
    try {
      if ($ppt.Presentations.Count -eq 0) { $ppt.Quit() }
    } catch {}
  }
}
`.trim();

  const res = await runExecFile('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-ExecutionPolicy',
    'Bypass',
    '-Command',
    script,
  ]);
  return res.ok && fs.existsSync(outputPdfPath) && fs.statSync(outputPdfPath).size > 200;
}

/**
 * Attempts 100%-fidelity PDF conversion via LibreOffice headless.
 */
async function convertViaLibreOffice(
  inputPath: string,
  outputDir: string,
  expectedPdfPath: string
): Promise<boolean> {
  const soffice = findLibreOfficeBinary() ?? 'soffice';
  const res = await runExecFile(soffice, [
    '--headless',
    '--norestore',
    '--convert-to',
    'pdf',
    '--outdir',
    outputDir,
    inputPath,
  ]);
  if (!res.ok) return false;
  const generatedName = `${path.basename(inputPath, path.extname(inputPath))}.pdf`;
  const generatedPath = path.join(outputDir, generatedName);
  if (fs.existsSync(generatedPath) && fs.statSync(generatedPath).size > 200) {
    if (path.resolve(generatedPath).toLowerCase() !== path.resolve(expectedPdfPath).toLowerCase()) {
      fs.renameSync(generatedPath, expectedPdfPath);
    }
    return true;
  }
  return fs.existsSync(expectedPdfPath) && fs.statSync(expectedPdfPath).size > 200;
}

// =============================================================================
// Minimal Zero-Dependency ZIP Reader (handles stored & deflate entries in .pptx)
// =============================================================================

export function readZipEntries(zipBuffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  // Locate End of Central Directory (EOCD) signature 0x06054b50 from the end
  let eocdOffset = -1;
  const minOffset = Math.max(0, zipBuffer.length - 65_557);
  for (let i = zipBuffer.length - 22; i >= minOffset; i--) {
    if (zipBuffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('El archivo no es un paquete PPTX/ZIP válido.');
  }

  const totalEntries = zipBuffer.readUInt16LE(eocdOffset + 10);
  let cdOffset = zipBuffer.readUInt32LE(eocdOffset + 16);

  for (let idx = 0; idx < totalEntries; idx++) {
    if (cdOffset + 46 > zipBuffer.length) break;
    if (zipBuffer.readUInt32LE(cdOffset) !== 0x02014b50) break;

    const compressionMethod = zipBuffer.readUInt16LE(cdOffset + 10);
    const compressedSize = zipBuffer.readUInt32LE(cdOffset + 20);
    const fileNameLen = zipBuffer.readUInt16LE(cdOffset + 28);
    const extraLen = zipBuffer.readUInt16LE(cdOffset + 30);
    const commentLen = zipBuffer.readUInt16LE(cdOffset + 32);
    const localHeaderOffset = zipBuffer.readUInt32LE(cdOffset + 42);

    const name = zipBuffer
      .subarray(cdOffset + 46, cdOffset + 46 + fileNameLen)
      .toString('utf-8')
      .replace(/\\/g, '/');
    cdOffset += 46 + fileNameLen + extraLen + commentLen;

    if (name.endsWith('/')) continue;
    if (localHeaderOffset + 30 > zipBuffer.length) continue;
    if (zipBuffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) continue;

    const lhNameLen = zipBuffer.readUInt16LE(localHeaderOffset + 26);
    const lhExtraLen = zipBuffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
    const compressedSlice = zipBuffer.subarray(dataStart, dataStart + compressedSize);

    try {
      if (compressionMethod === 0) {
        entries.set(name, Buffer.from(compressedSlice));
      } else if (compressionMethod === 8) {
        entries.set(name, zlib.inflateRawSync(compressedSlice));
      }
    } catch {
      // Skip corrupted/unsupported individual entry without aborting entire deck
    }
  }

  return entries;
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const cp = Number(dec);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    });
}

function extractParagraphsFromSlideXml(xml: string): string[] {
  const paragraphs: string[] = [];
  const pMatches = xml.match(/<a:p\b[^>]*>[\s\S]*?<\/a:p>/g) ?? [];
  for (const pXml of pMatches) {
    const runs = pXml.match(/<a:t\b[^>]*>[\s\S]*?<\/a:t>/g) ?? [];
    const text = runs
      .map((r) => decodeXmlEntities(r.replace(/<a:t\b[^>]*>/, '').replace(/<\/a:t>$/, '')))
      .join('')
      .trim();
    if (text) paragraphs.push(text);
  }
  return paragraphs;
}

function extractBackgroundColorFromSlideXml(xml: string): string | null {
  const bgMatch = xml.match(/<p:bg\b[\s\S]*?<a:srgbClr\s+val="([0-9A-Fa-f]{6})"/);
  return bgMatch ? `#${bgMatch[1]}` : null;
}

function parseRelationshipsXml(xml: string): Array<{ id: string; type: string; target: string }> {
  const rels: Array<{ id: string; type: string; target: string }> = [];
  const tagRegex = /<Relationship\b([^>]*)\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(xml)) !== null) {
    const attrs = m[1];
    const id = attrs.match(/\bId="([^"]+)"/)?.[1] ?? '';
    const type = attrs.match(/\bType="([^"]+)"/)?.[1] ?? '';
    const target = attrs.match(/\bTarget="([^"]+)"/)?.[1] ?? '';
    if (id && target) {
      rels.push({ id, type, target });
    }
  }
  return rels;
}

function resolveZipTarget(baseDir: string, rawTarget: string): string {
  const clean = rawTarget.replace(/\\/g, '/').trim();
  if (clean.startsWith('/')) {
    return path.posix.normalize(clean.replace(/^\/+/, ''));
  }
  return path.posix.normalize(path.posix.join(baseDir, clean)).replace(/^\/+/, '');
}

function resolveSlideOrder(entries: Map<string, Buffer>): string[] {
  // Try canonical order via ppt/presentation.xml + ppt/_rels/presentation.xml.rels
  const presXml = entries.get('ppt/presentation.xml')?.toString('utf-8');
  const presRels = entries.get('ppt/_rels/presentation.xml.rels')?.toString('utf-8');
  if (presXml && presRels) {
    const relMap = new Map<string, string>();
    for (const rel of parseRelationshipsXml(presRels)) {
      relMap.set(rel.id, resolveZipTarget('ppt', rel.target));
    }
    const ordered: string[] = [];
    const sldRegex = /<p:sldId\b[^>]*\br:id="([^"]+)"/g;
    let m: RegExpExecArray | null;
    while ((m = sldRegex.exec(presXml)) !== null) {
      const resolved = relMap.get(m[1]);
      if (resolved && entries.has(resolved)) ordered.push(resolved);
    }
    if (ordered.length > 0) return ordered;
  }

  // Fallback: natural numeric order of ppt/slides/slideN.xml
  return Array.from(entries.keys())
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml$/i)?.[1] ?? 0);
      const nb = Number(b.match(/slide(\d+)\.xml$/i)?.[1] ?? 0);
      return na - nb;
    });
}

function extractImageTargetsForSlide(slidePath: string, entries: Map<string, Buffer>): string[] {
  const fileName = path.posix.basename(slidePath);
  const relsPath = `ppt/slides/_rels/${fileName}.rels`;
  const relsXml = entries.get(relsPath)?.toString('utf-8');
  if (!relsXml) return [];

  const images: string[] = [];
  for (const rel of parseRelationshipsXml(relsXml)) {
    if (!rel.type.endsWith('/image')) continue;
    const resolved = resolveZipTarget('ppt/slides', rel.target);
    if (entries.has(resolved)) images.push(resolved);
  }
  return images;
}

/**
 * Pure Node.js fallback extractor for .pptx files when neither Microsoft PowerPoint
 * nor LibreOffice is installed on the host Windows computer.
 * Converts each slide into a ready-to-project 16:9 Slide preserving text & embedded images.
 */
export function extractPptxSlidesNative(
  pptxPath: string,
  managedMediaRoot: string
): { slides: Slide[]; embeddedAssets: Asset[] } {
  const buf = fs.readFileSync(pptxPath);
  const entries = readZipEntries(buf);
  const slidePaths = resolveSlideOrder(entries);
  if (slidePaths.length === 0) {
    throw new Error('No se encontraron diapositivas legibles dentro del archivo PowerPoint (.pptx).');
  }

  const deckName = path.basename(pptxPath, path.extname(pptxPath));
  const now = new Date().toISOString();
  const mediaOutDir = path.join(managedMediaRoot, 'pptx-media');
  const savedMediaByZipPath = new Map<string, Asset>();
  const embeddedAssets: Asset[] = [];
  const slides: Slide[] = [];

  for (let i = 0; i < slidePaths.length; i++) {
    const slidePath = slidePaths[i];
    const xml = entries.get(slidePath)?.toString('utf-8') ?? '';
    const paragraphs = extractParagraphsFromSlideXml(xml);
    const bgHex = extractBackgroundColorFromSlideXml(xml) ?? '#071B35';
    const imageZipPaths = extractImageTargetsForSlide(slidePath, entries);

    const slideImageAssets: Asset[] = [];
    for (const imgZipPath of imageZipPaths) {
      let existing = savedMediaByZipPath.get(imgZipPath);
      if (!existing) {
        const imgBuf = entries.get(imgZipPath);
        if (!imgBuf || imgBuf.length === 0) continue;
        const ext = path.extname(imgZipPath).toLowerCase();
        const det = detectMediaTypeFromExtension(ext);
        if (det.mediaType !== 'image') continue;

        fs.mkdirSync(mediaOutDir, { recursive: true });
        const assetId = generateId('pptximg');
        const outFile = path.join(mediaOutDir, `${assetId}${ext}`);
        fs.writeFileSync(outFile, imgBuf);

        existing = {
          id: assetId,
          category: 'documentos',
          ministry: 'general',
          displayName: `${deckName} — Imagen ${embeddedAssets.length + 1}`,
          managedPath: outFile,
          mimeType: det.mimeType,
          mediaType: 'image',
          tags: ['pptx', 'presentacion'],
          fileSize: imgBuf.length,
          status: 'available',
          source: 'imported',
          updatedAt: now,
        };
        savedMediaByZipPath.set(imgZipPath, existing);
        embeddedAssets.push(existing);
      }
      slideImageAssets.push(existing);
    }

    const elements: SlideElement[] = [];
    let backgroundAssetId: string | undefined;
    let backgroundOverlayOpacity = 0;

    if (slideImageAssets.length > 0 && paragraphs.length === 0) {
      // Image-only slide (common in church sermon/event PPTX decks!)
      elements.push({
        id: generateId('el'),
        type: 'image',
        assetId: slideImageAssets[0].id,
        objectFit: 'contain',
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        zIndex: 1,
      });
    } else {
      if (slideImageAssets.length > 0) {
        backgroundAssetId = slideImageAssets[0].id;
        backgroundOverlayOpacity = 0.45;
      }
      const titleText = paragraphs[0] ?? `${deckName} — Diapositiva ${i + 1}`;
      const bodyText = paragraphs.slice(1).join('\n');

      elements.push({
        id: generateId('el'),
        type: 'text',
        text: titleText,
        x: 7,
        y: bodyText ? 12 : 28,
        width: 86,
        height: bodyText ? 22 : 44,
        zIndex: 2,
        fontSize: bodyText ? 6.2 : 7.0,
        fontWeight: 'bold',
        color: '#FFD100',
        textAlign: 'center',
      });

      if (bodyText) {
        elements.push({
          id: generateId('el'),
          type: 'text',
          text: bodyText,
          x: 8,
          y: 36,
          width: 84,
          height: 54,
          zIndex: 3,
          fontSize: bodyText.length > 260 ? 3.4 : 4.4,
          fontWeight: 'normal',
          color: '#F8FAFC',
          textAlign: 'center',
          lineHeight: 1.35,
        });
      }
    }

    slides.push({
      id: generateId('slide'),
      title: `${deckName} · ${String(i + 1).padStart(2, '0')}`,
      templateCategory: 'tema',
      ministry: 'general',
      aspectRatio: '16:9',
      backgroundColor: bgHex,
      backgroundAssetId,
      backgroundOverlayOpacity,
      elements,
      isTemplate: false,
      updatedAt: now,
    });
  }

  return { slides, embeddedAssets };
}

/**
 * Full PowerPoint import pipeline:
 * 1) Reuses cached converted PDF if the exact same PowerPoint (SHA-256) was already imported.
 * 2) Tries Microsoft PowerPoint COM -> PDF (100% fidelity on Windows with Office).
 * 3) Tries LibreOffice headless -> PDF (100% fidelity on PCs with LibreOffice).
 * 4) Falls back to native zero-dependency .pptx OpenXML -> 16:9 Slides extractor.
 */
export async function importPowerPointPresentation(opts: {
  filePath: string;
  managedMediaRoot: string;
  existingAssets: Asset[];
  disableExternalConverters?: boolean;
  onProgress?: (detail: string, percent: number) => void;
}): Promise<PptxImportResult> {
  const { filePath, managedMediaRoot, existingAssets, disableExternalConverters, onProgress } = opts;
  const ext = path.extname(filePath).toLowerCase();
  const baseName = path.basename(filePath, ext);
  const sourceHash = computeFileSha256(filePath);
  const sourceTag = `pptx-src:${sourceHash.slice(0, 16)}`;

  // 1) Reuse already converted PDF if identical PPTX/PPT was imported earlier!
  const existingConverted = existingAssets.find(
    (a) =>
      a.mediaType === 'pdf' &&
      a.status === 'available' &&
      (a.tags.includes(sourceTag) || a.contentHash === sourceHash)
  );
  if (existingConverted) {
    return {
      mode: 'reused-pdf',
      engine: 'cache',
      pdfAsset: existingConverted,
      slideCount: 0,
      note: `«${baseName}» ya estaba convertido y listo en Presentaciones (se reutilizó sin duplicar).`,
    };
  }

  const outDir = path.join(managedMediaRoot, 'presentaciones-pptx');
  fs.mkdirSync(outDir, { recursive: true });
  const safeBase = baseName.replace(/[^\w\s-]/g, '_').slice(0, 60);
  const pdfOutPath = path.join(outDir, `${safeBase}_${sourceHash.slice(0, 10)}.pdf`);

  if (!disableExternalConverters) {
    onProgress?.(`Convirtiendo «${baseName}${ext}» con PowerPoint...`, 30);
    let convertedEngine: 'powerpoint-com' | 'libreoffice' | null = null;

    if (await convertViaPowerPointCom(filePath, pdfOutPath)) {
      convertedEngine = 'powerpoint-com';
    } else {
      onProgress?.(`Intentando conversión con LibreOffice...`, 55);
      if (await convertViaLibreOffice(filePath, outDir, pdfOutPath)) {
        convertedEngine = 'libreoffice';
      }
    }

    if (convertedEngine && fs.existsSync(pdfOutPath)) {
      const stat = fs.statSync(pdfOutPath);
      const pdfAsset: Asset = {
        id: generateId('pptxpdf'),
        category: 'documentos',
        ministry: 'general',
        displayName: `${baseName} (PowerPoint)`,
        managedPath: pdfOutPath,
        mimeType: 'application/pdf',
        mediaType: 'pdf',
        tags: ['pdf', 'pptx', 'powerpoint', sourceTag],
        fileSize: stat.size,
        mtimeMs: stat.mtimeMs,
        contentHash: sourceHash,
        status: 'available',
        source: 'imported',
        updatedAt: new Date().toISOString(),
      };
      onProgress?.('Presentación PowerPoint convertida con fidelidad completa.', 95);
      return {
        mode: 'pdf-converted',
        engine: convertedEngine,
        pdfAsset,
        slideCount: 0,
        note: `PowerPoint «${baseName}» convertido con ${
          convertedEngine === 'powerpoint-com' ? 'Microsoft PowerPoint' : 'LibreOffice'
        } y listo para proyectar.`,
      };
    }
  }

  // 4) Zero-dependency native .pptx fallback (no Office/LibreOffice required!)
  if (ext !== '.pptx' && ext !== '.ppsx') {
    throw new Error(
      `El formato antiguo «${ext}» requiere Microsoft PowerPoint o LibreOffice instalado para convertirse. Guarda tu presentación como .pptx o .pdf e intenta de nuevo.`
    );
  }

  onProgress?.(`Extrayendo diapositivas nativas de «${baseName}${ext}»...`, 65);
  const { slides, embeddedAssets } = extractPptxSlidesNative(filePath, managedMediaRoot);
  onProgress?.(`${slides.length} diapositivas importadas.`, 95);

  return {
    mode: 'native-slides',
    engine: 'native-openxml',
    slides,
    embeddedAssets,
    slideCount: slides.length,
    note: `PowerPoint «${baseName}» importado en modo nativo (${slides.length} diapositivas 16:9). Para fidelidad tipográfica exacta instala Microsoft PowerPoint o LibreOffice.`,
  };
}
