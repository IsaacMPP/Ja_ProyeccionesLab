// =============================================================================
// Tests: Offline PowerPoint (.pptx / .ppt) Importer — ZIP Reader, OpenXML Slide
// Order, Text & Embedded Image Extraction, and SHA-256 Cache Reuse (T26)
// =============================================================================

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import {
  extractPptxSlidesNative,
  importPowerPointPresentation,
  readZipEntries,
} from '../src/main/pptxImporter';
import { computeFileSha256 } from '../src/main/assetDedupe';
import type { Asset } from '../src/shared/types';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

/** Builds a valid ZIP buffer with deflate-compressed entries (for synthetic .pptx tests) */
function buildTestZip(files: Record<string, Buffer | string>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const [name, raw] of Object.entries(files)) {
    const nameBuf = Buffer.from(name, 'utf-8');
    const dataBuf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw, 'utf-8');
    const compressed = zlib.deflateRawSync(dataBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(files).length, 8);
  eocd.writeUInt16LE(Object.keys(files).length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

afterEach(() => {
  for (const d of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe('PowerPoint Offline Importer (.pptx / .ppt) (T26)', () => {
  it('extracts ordered slides, UTF-8 text, background color, and embedded PNG images natively', async () => {
    const dir = makeTempDir('ja-pptx-');
    const pptxPath = path.join(dir, 'Sermon_Sabado.pptx');
    const mediaRoot = path.join(dir, 'managed');

    // Minimal valid 1x1 PNG bytes
    const pngBytes = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );

    const zipBuf = buildTestZip({
      'ppt/presentation.xml': `<p:presentation><p:sldIdLst><p:sldId id="256" r:id="rId2"/><p:sldId id="257" r:id="rId1"/></p:sldIdLst></p:presentation>`,
      'ppt/_rels/presentation.xml.rels': `<Relationships><Relationship Id="rId1" Target="slides/slide2.xml"/><Relationship Id="rId2" Target="slides/slide1.xml"/></Relationships>`,
      'ppt/slides/slide1.xml': `<p:sld><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="102943"/></a:solidFill></p:bgPr></p:bg><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Bienvenidos Sábado JA</a:t></a:r></a:p><a:p><a:r><a:t>Iglesia &amp; Clubes</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`,
      'ppt/slides/_rels/slide1.xml.rels': `<Relationships><Relationship Id="rImg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/></Relationships>`,
      'ppt/slides/slide2.xml': `<p:sld><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Segunda Diapositiva</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`,
      'ppt/media/image1.png': pngBytes,
    });
    fs.writeFileSync(pptxPath, zipBuf);

    const parsedZip = readZipEntries(zipBuf);
    expect(parsedZip.size).toBe(6);

    const nativeRes = extractPptxSlidesNative(pptxPath, mediaRoot);
    expect(nativeRes.slides).toHaveLength(2);
    expect(nativeRes.embeddedAssets).toHaveLength(1);
    expect(nativeRes.slides[0].backgroundColor).toBe('#102943');
    expect(nativeRes.slides[0].backgroundAssetId).toBe(nativeRes.embeddedAssets[0].id);
    expect(nativeRes.slides[0].elements[0].text).toBe('Bienvenidos Sábado JA');
    expect(nativeRes.slides[0].elements[1].text).toBe('Iglesia & Clubes');
    expect(nativeRes.slides[1].elements[0].text).toBe('Segunda Diapositiva');
    expect(fs.existsSync(nativeRes.embeddedAssets[0].managedPath!)).toBe(true);

    // End-to-end importPowerPointPresentation fallback when external converters are unavailable
    const importRes = await importPowerPointPresentation({
      filePath: pptxPath,
      managedMediaRoot: mediaRoot,
      existingAssets: [],
      disableExternalConverters: true,
    });
    expect(importRes.mode).toBe('native-slides');
    expect(importRes.engine).toBe('native-openxml');
    expect(importRes.slideCount).toBe(2);

    // SHA-256 cache reuse when the exact same PowerPoint was already converted to PDF
    const srcHash = computeFileSha256(pptxPath);
    const cachedPdf: Asset = {
      id: 'pptxpdf-cached',
      category: 'documentos',
      ministry: 'general',
      displayName: 'Sermon_Sabado (PowerPoint)',
      managedPath: path.join(mediaRoot, 'cached.pdf'),
      mimeType: 'application/pdf',
      mediaType: 'pdf',
      tags: ['pdf', 'pptx', `pptx-src:${srcHash.slice(0, 16)}`],
      contentHash: srcHash,
      status: 'available',
      source: 'imported',
      updatedAt: '2026-12-06T00:00:00.000Z',
    };
    const reused = await importPowerPointPresentation({
      filePath: pptxPath,
      managedMediaRoot: mediaRoot,
      existingAssets: [cachedPdf],
      disableExternalConverters: true,
    });
    expect(reused.mode).toBe('reused-pdf');
    expect(reused.pdfAsset?.id).toBe('pptxpdf-cached');
  });
});
