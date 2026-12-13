// =============================================================================
// JA PROYECCIONES LAB — Editable Church Ministries & Custom Sections Catalog
// Covers Adventist local church departments (Culto, JA, MM, MIA, Escuela Sabática,
// Conquistadores, Aventureros, Guías Mayores, Mayordomía, Familia, Música...)
// plus unlimited user-created sections with custom name, icon, color & sidebar pin!
// =============================================================================

import type { MinistrySection } from './types';

export const DEFAULT_MINISTRIES: readonly MinistrySection[] = [
  {
    id: 'general',
    name: 'Culto Divino / General',
    shortName: 'Culto',
    icon: '⛪',
    color: '#1B75BC',
    isBuiltIn: true,
    pinnedToSidebar: false,
    hidden: false,
    order: 1,
  },
  {
    id: 'ja',
    name: 'Jóvenes (JA)',
    shortName: 'JA',
    icon: '🌍',
    color: '#CA8A04',
    isBuiltIn: true,
    pinnedToSidebar: false,
    hidden: false,
    order: 2,
  },
  {
    id: 'mm',
    name: 'Ministerio de la Mujer (MM)',
    shortName: 'MM',
    icon: '🌸',
    color: '#DB2777',
    isBuiltIn: true,
    pinnedToSidebar: false,
    hidden: false,
    order: 3,
  },
  {
    id: 'mia',
    name: 'Ministerio Infantil (MIA)',
    shortName: 'MIA',
    icon: '🧸',
    color: '#EA580C',
    isBuiltIn: true,
    pinnedToSidebar: false,
    hidden: false,
    order: 4,
  },
  {
    id: 'escuela-sabatica',
    name: 'Escuela Sabática',
    shortName: 'Esc. Sabática',
    icon: '📚',
    color: '#0D9488',
    isBuiltIn: true,
    pinnedToSidebar: false,
    hidden: false,
    order: 5,
  },
  {
    id: 'conquistadores',
    name: 'Conquistadores',
    shortName: 'Conq.',
    icon: '🔺',
    color: '#D97706',
    isBuiltIn: true,
    pinnedToSidebar: false,
    hidden: false,
    order: 6,
  },
  {
    id: 'aventureros',
    name: 'Aventureros',
    shortName: 'Avent.',
    icon: '🌟',
    color: '#9F1239',
    isBuiltIn: true,
    pinnedToSidebar: false,
    hidden: false,
    order: 7,
  },
  {
    id: 'gm',
    name: 'Guías Mayores',
    shortName: 'GM',
    icon: '🛡',
    color: '#1D4ED8',
    isBuiltIn: true,
    pinnedToSidebar: false,
    hidden: false,
    order: 8,
  },
  {
    id: 'mayordomia',
    name: 'Mayordomía',
    shortName: 'Mayordomía',
    icon: '🤝',
    color: '#16A34A',
    isBuiltIn: true,
    pinnedToSidebar: false,
    hidden: false,
    order: 9,
  },
  {
    id: 'ministerio-personal',
    name: 'Ministerio Personal',
    shortName: 'Min. Personal',
    icon: '✨',
    color: '#7C3AED',
    isBuiltIn: true,
    pinnedToSidebar: false,
    hidden: false,
    order: 10,
  },
  {
    id: 'familia',
    name: 'Ministerio de la Familia',
    shortName: 'Familia',
    icon: '🏠',
    color: '#0284C7',
    isBuiltIn: true,
    pinnedToSidebar: false,
    hidden: false,
    order: 11,
  },
  {
    id: 'musica',
    name: 'Ministerio de Música',
    shortName: 'Música',
    icon: '🎼',
    color: '#9333EA',
    isBuiltIn: true,
    pinnedToSidebar: false,
    hidden: false,
    order: 12,
  },
  {
    id: 'mexico',
    name: 'México / Patria',
    shortName: 'México',
    icon: '🇲🇽',
    color: '#15803D',
    isBuiltIn: true,
    pinnedToSidebar: false,
    hidden: false,
    order: 13,
  },
  {
    id: 'biblia',
    name: 'Biblia',
    shortName: 'Biblia',
    icon: '📖',
    color: '#475569',
    isBuiltIn: true,
    pinnedToSidebar: false,
    hidden: false,
    order: 14,
  },
];

export const MINISTRY_ICON_PRESETS = [
  '⛪',
  '🌸',
  '🧸',
  '📚',
  '🌍',
  '🔺',
  '🌟',
  '🛡',
  '🤝',
  '✨',
  '🏠',
  '🎼',
  '🔥',
  '⛺',
  '🙏',
  '🎤',
  '🎬',
  '💛',
];

export const MINISTRY_COLOR_PRESETS = [
  '#1B75BC',
  '#DB2777',
  '#EA580C',
  '#0D9488',
  '#CA8A04',
  '#16A34A',
  '#7C3AED',
  '#DC2626',
  '#0284C7',
  '#9333EA',
];

export function normalizeMinistryId(id?: string | null): string {
  if (!id) return 'general';
  if (id === 'lj') return 'ja';
  return id;
}

/**
 * Merges DEFAULT_MINISTRIES with any user overrides & custom user-created sections,
 * preserving order and guaranteeing every built-in ministry has sane defaults.
 */
export function resolveMinistries(saved?: MinistrySection[] | null): MinistrySection[] {
  const byId = new Map<string, MinistrySection>();
  for (const def of DEFAULT_MINISTRIES) {
    byId.set(def.id, { ...def });
  }
  if (Array.isArray(saved)) {
    for (const item of saved) {
      if (!item || !item.id || !item.name) continue;
      const existing = byId.get(item.id);
      if (existing) {
        byId.set(item.id, {
          ...existing,
          ...item,
          isBuiltIn: true,
        });
      } else {
        byId.set(item.id, {
          id: item.id,
          name: item.name,
          shortName: item.shortName || item.name,
          icon: item.icon || '📁',
          color: item.color || '#1B75BC',
          isBuiltIn: false,
          pinnedToSidebar: Boolean(item.pinnedToSidebar),
          hidden: Boolean(item.hidden),
          order: typeof item.order === 'number' ? item.order : byId.size + 1,
        });
      }
    }
  }
  return Array.from(byId.values()).sort((a, b) => a.order - b.order);
}

export function getVisibleMinistries(saved?: MinistrySection[] | null): MinistrySection[] {
  return resolveMinistries(saved).filter((m) => !m.hidden);
}

export function getPinnedMinistries(saved?: MinistrySection[] | null): MinistrySection[] {
  return getVisibleMinistries(saved).filter((m) => Boolean(m.pinnedToSidebar));
}

export function findMinistryById(
  id: string | undefined | null,
  saved?: MinistrySection[] | null
): MinistrySection {
  const norm = normalizeMinistryId(id);
  const all = resolveMinistries(saved);
  return all.find((m) => m.id === norm) ?? all[0];
}

export function createCustomMinistry(
  input: { name: string; icon?: string; color?: string; pinnedToSidebar?: boolean },
  existing: MinistrySection[]
): MinistrySection {
  const trimmed = input.name.trim();
  const slug = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  const id = `min-${slug || 'custom'}-${Date.now().toString(36).slice(-4)}`;
  const maxOrder = existing.reduce((max, m) => Math.max(max, m.order), 0);
  return {
    id,
    name: trimmed,
    shortName: trimmed.length > 14 ? `${trimmed.slice(0, 13)}…` : trimmed,
    icon: input.icon || '📁',
    color: input.color || '#1B75BC',
    isBuiltIn: false,
    pinnedToSidebar: Boolean(input.pinnedToSidebar),
    hidden: false,
    order: maxOrder + 1,
  };
}

export function upsertMinistry(
  current: MinistrySection[] | undefined | null,
  updated: MinistrySection
): MinistrySection[] {
  const resolved = resolveMinistries(current);
  const idx = resolved.findIndex((m) => m.id === updated.id);
  if (idx >= 0) {
    resolved[idx] = { ...resolved[idx], ...updated };
  } else {
    resolved.push(updated);
  }
  return resolved.sort((a, b) => a.order - b.order);
}

export function deleteOrHideMinistry(
  current: MinistrySection[] | undefined | null,
  id: string
): { nextList: MinistrySection[]; wasBuiltIn: boolean } {
  const resolved = resolveMinistries(current);
  const target = resolved.find((m) => m.id === id);
  if (!target) return { nextList: resolved, wasBuiltIn: false };
  if (target.id === 'general') {
    return { nextList: resolved, wasBuiltIn: true };
  }
  if (target.isBuiltIn) {
    return {
      nextList: resolved.map((m) =>
        m.id === id ? { ...m, hidden: true, pinnedToSidebar: false } : m
      ),
      wasBuiltIn: true,
    };
  }
  return {
    nextList: resolved.filter((m) => m.id !== id),
    wasBuiltIn: false,
  };
}
