// =============================================================================
// JA PROYECCIONES LAB — Configurable Keyboard Shortcut Matcher
// Parses user-defined bindings like "F9", "Shift+F10", "Ctrl+ArrowRight", "Ctrl+Shift+M"
// and matches against KeyboardEvent cleanly across Windows & macOS (Cmd == Ctrl).
// =============================================================================

export interface ShortcutKeyLike {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

const KEY_ALIASES: Record<string, string> = {
  left: 'arrowleft',
  right: 'arrowright',
  up: 'arrowup',
  down: 'arrowdown',
  esc: 'escape',
  space: ' ',
  spacebar: ' ',
  del: 'delete',
  return: 'enter',
};

function normalizeKeyName(raw: string): string {
  const k = raw.trim().toLowerCase();
  return KEY_ALIASES[k] ?? k;
}

export function matchesShortcut(ev: ShortcutKeyLike, binding: string | undefined | null): boolean {
  if (!binding || !binding.trim()) return false;
  const parts = binding
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;

  let needCtrl = false;
  let needShift = false;
  let needAlt = false;
  let mainKey = '';

  for (const part of parts) {
    const low = part.toLowerCase();
    if (low === 'ctrl' || low === 'control' || low === 'cmd' || low === 'meta' || low === 'cmdorctrl') {
      needCtrl = true;
    } else if (low === 'shift') {
      needShift = true;
    } else if (low === 'alt' || low === 'option') {
      needAlt = true;
    } else {
      mainKey = normalizeKeyName(part);
    }
  }

  if (!mainKey) return false;

  const hasCtrl = Boolean(ev.ctrlKey || ev.metaKey);
  const hasShift = Boolean(ev.shiftKey);
  const hasAlt = Boolean(ev.altKey);

  if (hasCtrl !== needCtrl) return false;
  if (hasShift !== needShift) return false;
  if (hasAlt !== needAlt) return false;

  return normalizeKeyName(ev.key) === mainKey;
}
