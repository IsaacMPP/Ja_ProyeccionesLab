// =============================================================================
// JA PROYECCIONES LAB — Reusable Floating Right-Click Context Menu
// Keeps media cards uncluttered while exposing advanced actions cleanly.
// =============================================================================

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface ContextMenuItem {
  id: string;
  label: string;
  icon?: string;
  active?: boolean;
  danger?: boolean;
  dividerBefore?: boolean;
  onClick: () => void;
}

interface Props {
  x: number;
  y: number;
  title?: string;
  items: ContextMenuItem[];
  onClose: () => void;
}

export const ContextMenu: React.FC<Props> = ({ x, y, title, items, onClose }) => {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 10;
    const clampedLeft = Math.max(pad, Math.min(x, window.innerWidth - rect.width - pad));
    const clampedTop = Math.max(pad, Math.min(y, window.innerHeight - rect.height - pad));
    setPos({ left: clampedLeft, top: clampedTop });
  }, [x, y, items.length]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onScroll = () => onClose();
    window.addEventListener('mousedown', onPointerDown, true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('mousedown', onPointerDown, true);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{
        position: 'fixed',
        left: pos.left,
        top: pos.top,
        zIndex: 10020,
        minWidth: 230,
        maxWidth: 300,
        background: 'rgba(7, 22, 46, 0.98)',
        border: '1px solid rgba(56, 152, 232, 0.45)',
        borderRadius: 10,
        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.65)',
        padding: '5px 4px',
        backdropFilter: 'blur(10px)',
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {title && (
        <div
          style={{
            padding: '5px 10px 6px',
            fontSize: 11,
            fontWeight: 700,
            color: 'var(--accent-gold)',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            marginBottom: 4,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {title}
        </div>
      )}
      {items.map((item) => (
        <React.Fragment key={item.id}>
          {item.dividerBefore && (
            <div
              style={{
                height: 1,
                background: 'rgba(255,255,255,0.08)',
                margin: '4px 6px',
              }}
            />
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              item.onClick();
              onClose();
            }}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '7px 10px',
              border: 'none',
              borderRadius: 6,
              background: item.active ? 'rgba(16, 185, 129, 0.16)' : 'transparent',
              color: item.danger
                ? '#FCA5A5'
                : item.active
                ? '#6EE7B7'
                : '#E2EDF9',
              fontSize: 12,
              fontWeight: item.active ? 700 : 500,
              textAlign: 'left',
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = item.danger
                ? 'rgba(220, 38, 38, 0.22)'
                : 'rgba(36, 140, 224, 0.24)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = item.active
                ? 'rgba(16, 185, 129, 0.16)'
                : 'transparent';
            }}
          >
            <span style={{ width: 16, textAlign: 'center', flexShrink: 0 }}>
              {item.icon ?? ''}
            </span>
            <span style={{ flex: 1 }}>{item.label}</span>
          </button>
        </React.Fragment>
      ))}
    </div>
  );
};
