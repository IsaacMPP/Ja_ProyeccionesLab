// @vitest-environment jsdom
// =============================================================================
// T40 — Performance & Memory Optimization Suite (v1.33.0)
// Verifies:
// 1. VideoPosterThumb renders lightweight cached JPEG `<img src="...?poster=1">`
//    instead of heavy simultaneous `<video>` hardware decoders.
// 2. PdfPageCanvas bounded LRU cache evicts oldest documents and calls doc.destroy().
// 3. JaProyeccionesDatabase.getHymnalItem() provides O(1) indexed lookup and
//    invalidates cleanly when hymnal collections change.
// =============================================================================

import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VideoPosterThumb } from '../src/renderer/components/VideoPosterThumb';
import { JaProyeccionesDatabase } from '../src/main/database';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const destroySpies: Array<ReturnType<typeof vi.fn>> = [];

vi.mock('pdfjs-dist', () => {
  return {
    GlobalWorkerOptions: { workerSrc: '' },
    getDocument: vi.fn(() => {
      const destroy = vi.fn();
      destroySpies.push(destroy);
      return {
        promise: Promise.resolve({
          numPages: 1,
          destroy,
          getPage: vi.fn(),
        }),
      };
    }),
  };
});

import {
  clearPdfDocCache,
  getPdfCacheSize,
  loadPdfDocument,
} from '../src/renderer/components/PdfPageCanvas';

afterEach(() => {
  clearPdfDocCache();
  destroySpies.length = 0;
  vi.restoreAllMocks();
});

describe('T40: Performance, RAM & Installer Optimizations', () => {
  it('VideoPosterThumb uses lightweight ?poster=1 JPEG image and never mounts <video> decoders', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root: Root = createRoot(container);
    try {
      act(() => {
        root.render(
          <VideoPosterThumb src="ja-media://hymnal-item/himno-001" alt="001 Santo, Santo" />
        );
      });

      expect(container.querySelector('video')).toBeNull();
      const img = container.querySelector('img');
      expect(img).not.toBeNull();
      expect(img?.getAttribute('src')).toBe('ja-media://hymnal-item/himno-001?poster=1');
      expect(img?.getAttribute('loading')).toBe('lazy');
      expect(img?.getAttribute('decoding')).toBe('async');

      // Graceful fallback if poster fails
      act(() => {
        img!.dispatchEvent(new Event('error'));
      });
      expect(container.querySelector('img')).toBeNull();
      expect(container.textContent).toContain('▶');
    } finally {
      act(() => {
        root.unmount();
      });
      container.remove();
    }
  });

  it('PdfPageCanvas LRU cache caps open PDF documents at 3 and calls destroy() on evicted docs', async () => {
    const fakeBytes = new Uint8Array([37, 80, 68, 70]).buffer; // %PDF
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        arrayBuffer: async () => fakeBytes,
      }))
    );

    await loadPdfDocument('http://local/doc1.pdf');
    await loadPdfDocument('http://local/doc2.pdf');
    await loadPdfDocument('http://local/doc3.pdf');
    expect(getPdfCacheSize()).toBe(3);
    expect(destroySpies.length).toBe(3);
    expect(destroySpies[0]).not.toHaveBeenCalled();

    // Access doc1 so doc2 becomes least-recently-used
    await loadPdfDocument('http://local/doc1.pdf');
    // Load doc4 -> must evict doc2 and destroy it
    await loadPdfDocument('http://local/doc4.pdf');

    // Flush microtasks for async destroyPdfPromise
    await Promise.resolve();
    await Promise.resolve();

    expect(getPdfCacheSize()).toBe(3);
    expect(destroySpies[1]).toHaveBeenCalledTimes(1);
    expect(destroySpies[0]).not.toHaveBeenCalled();
  });

  it('JaProyeccionesDatabase.getHymnalItem returns indexed O(1) match and updates after saveHymnalItems', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-perf-db-'));
    try {
      const db = new JaProyeccionesDatabase({
        dbFilePath: path.join(tmpDir, 'test.sqlite'),
        managedMediaRoot: path.join(tmpDir, 'managed'),
      });
      await db.initialize();

      const now = new Date().toISOString();
      db.saveHymnalItems('himnario', [
        {
          id: 'himnario:h001',
          collectionId: 'himnario',
          number: 1,
          title: 'Santo, Santo, Santo',
          fileName: '001.mp4',
          rootPath: tmpDir,
          relativePath: '001.mp4',
          mediaType: 'video',
          mimeType: 'video/mp4',
          extension: '.mp4',
          sizeBytes: 1234,
          updatedAt: now,
        },
      ]);

      expect(db.getHymnalItem('himnario:h001')?.title).toBe('Santo, Santo, Santo');
      expect(db.getHymnalItem('himnario:missing')).toBeUndefined();

      // Update collection and verify cache invalidation
      db.saveHymnalItems('himnario', [
        {
          id: 'himnario:h001',
          collectionId: 'himnario',
          number: 1,
          title: 'Santo, Santo, Santo (Remaster)',
          fileName: '001.mp4',
          rootPath: tmpDir,
          relativePath: '001.mp4',
          mediaType: 'video',
          mimeType: 'video/mp4',
          extension: '.mp4',
          sizeBytes: 2234,
          updatedAt: now,
        },
      ]);
      expect(db.getHymnalItem('himnario:h001')?.title).toBe('Santo, Santo, Santo (Remaster)');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
