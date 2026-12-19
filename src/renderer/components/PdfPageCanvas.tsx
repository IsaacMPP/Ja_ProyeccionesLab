import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfPageCanvasProps {
  pdfUrl: string;
  pageNumber: number;
  scale?: number;
  className?: string;
  onNumPages?: (numPages: number) => void;
  silentOnError?: boolean;
}

const MAX_PDF_DOC_CACHE = 3;
const pdfDocCache = new Map<string, Promise<pdfjsLib.PDFDocumentProxy>>();

function destroyPdfPromise(promise: Promise<pdfjsLib.PDFDocumentProxy>): void {
  promise
    .then((doc) => {
      try {
        doc.destroy();
      } catch {
        // ignore cleanup errors on already-destroyed proxy
      }
    })
    .catch(() => {
      // failed loads already rejected
    });
}

export function getPdfCacheSize(): number {
  return pdfDocCache.size;
}

export function clearPdfDocCache(): void {
  for (const promise of pdfDocCache.values()) {
    destroyPdfPromise(promise);
  }
  pdfDocCache.clear();
}

async function resolvePdfBytes(url: string): Promise<Uint8Array> {
  // 1) Preferred fast path in Electron: direct authorized IPC binary read (immune to file:// CORS & status 0)
  if (url.startsWith('ja-media://') && typeof window !== 'undefined' && window.jaProyecciones?.readPdfBytes) {
    const raw = await window.jaProyecciones.readPdfBytes(url);
    if (raw && raw.byteLength > 0) {
      return new Uint8Array(raw);
    }
  }

  // 2) Fallback: fetch full ArrayBuffer
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`No se pudo cargar el archivo PDF (HTTP ${res.status}).`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

export function loadPdfDocument(url: string): Promise<pdfjsLib.PDFDocumentProxy> {
  const existing = pdfDocCache.get(url);
  if (existing) {
    // Refresh LRU recency
    pdfDocCache.delete(url);
    pdfDocCache.set(url, existing);
    return existing;
  }

  // Evict least-recently-used PDF document(s) so RAM stays bounded during long services
  while (pdfDocCache.size >= MAX_PDF_DOC_CACHE) {
    const oldestKey = pdfDocCache.keys().next().value;
    if (!oldestKey) break;
    const oldestPromise = pdfDocCache.get(oldestKey);
    pdfDocCache.delete(oldestKey);
    if (oldestPromise) destroyPdfPromise(oldestPromise);
  }

  const promise = resolvePdfBytes(url)
    .then((data) => pdfjsLib.getDocument({ data }).promise)
    .catch((err) => {
      // Never leave failed promises stuck in cache!
      pdfDocCache.delete(url);
      throw err;
    });
  pdfDocCache.set(url, promise);
  return promise;
}

export const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  pdfUrl,
  pageNumber,
  scale = 1.5,
  className,
  onNumPages,
  silentOnError = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const render = async () => {
      try {
        setError(null);
        const doc = await loadPdfDocument(pdfUrl);
        if (cancelled) return;
        onNumPages?.(doc.numPages);

        const safePage = Math.max(1, Math.min(pageNumber, doc.numPages));
        const page = await doc.getPage(safePage);
        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);

        renderTask = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });
        await renderTask.promise;
      } catch (err) {
        if (!cancelled) {
          const msg = (err as Error)?.message || 'Error al renderizar página PDF.';
          if (!msg.includes('Rendering cancelled')) {
            setError(msg);
          }
        }
      }
    };

    render();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // ignore
      }
    };
  }, [pdfUrl, pageNumber, scale, onNumPages]);

  // Free GPU canvas backing store when component unmounts
  useEffect(() => {
    return () => {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }, []);

  if (error) {
    if (silentOnError) return null;
    return (
      <div className="flex items-center justify-center p-4 text-xs text-red-400 bg-red-950/30 rounded border border-red-900/50">
        No se pudo mostrar la página PDF: {error}
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }}
    />
  );
};
