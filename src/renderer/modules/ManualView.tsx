// =============================================================================
// JA PROYECCIONES LAB — Módulo Manual Oficial UMSE 2026 (Sticky Nav + Responsive)
// =============================================================================

import React, { useState } from 'react';
import { MANUAL_TOC } from '../../data/catalog';
import { PdfPageCanvas } from '../components/PdfPageCanvas';

interface Props {
  manualPdfUrl: string | null;
  pageNumber: number;
  onPageChange: (page: number) => void;
}

export const ManualView: React.FC<Props> = ({ manualPdfUrl, pageNumber, onPageChange }) => {
  const [totalPages, setTotalPages] = useState(38);

  return (
    <div className="module-shell">
      <div className="module-sticky-bar">
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <strong style={{ fontSize: 13.5 }}>📘 Manual de Ceremonias de Clubes JA — UMSE 2026</strong>
          <div className="row" style={{ gap: 6 }}>
            <button
              className="btn btn-xs"
              disabled={pageNumber <= 1}
              onClick={() => onPageChange(Math.max(1, pageNumber - 1))}
            >
              ← Anterior
            </button>
            <span style={{ fontSize: 12 }}>
              Página <strong>{pageNumber}</strong> / {totalPages}
            </span>
            <button
              className="btn btn-xs btn-primary"
              disabled={pageNumber >= totalPages}
              onClick={() => onPageChange(Math.min(totalPages, pageNumber + 1))}
            >
              Siguiente →
            </button>
          </div>
        </div>
      </div>

      <div className="module-scroll-area">
        <div className="split-pane">
          <div className="panel col" style={{ maxHeight: 540, overflowY: 'auto' }}>
            <strong style={{ fontSize: 12.5, color: 'var(--accent-gold)' }}>Índice oficial</strong>
            {MANUAL_TOC.map((entry) => (
              <button
                key={`${entry.title}-${entry.page}`}
                className={`nav-item ${pageNumber === entry.page ? 'active' : ''}`}
                style={{ padding: '6px 8px', fontSize: 12 }}
                onClick={() => onPageChange(entry.page)}
              >
                <span style={{ flex: 1 }}>{entry.title}</span>
                <span className="nav-item-badge">p. {entry.page}</span>
              </button>
            ))}
          </div>

          <div className="panel col" style={{ minHeight: 420 }}>
            {!manualPdfUrl ? (
              <div className="notice-banner notice-warn">
                El PDF del Manual UMSE 2026 no fue localizado en los recursos internos.
              </div>
            ) : (
              <div style={{ flex: 1, minHeight: 420, background: '#050E1B', borderRadius: 6, overflow: 'auto' }}>
                <PdfPageCanvas
                  pdfUrl={manualPdfUrl}
                  pageNumber={pageNumber}
                  onNumPages={setTotalPages}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
