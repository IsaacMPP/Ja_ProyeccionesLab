// =============================================================================
// JA PROYECCIONES LAB — Shared Drag & Drop Protocol (Programa & Lista musical)
// Enables smooth FreeShow-style dragging from Himnario, Multimedia, Clubes,
// Plantillas, Biblia, and Fondos directly into Programa de culto or Lista musical.
// =============================================================================

import type React from 'react';
import type { Asset, BibleStyleConfig, ManualTextSlideData, SavedYouTubeVideo } from '../shared/types';

export const JA_DRAG_MIME = 'application/x-ja-proyecciones-item';

export type DragItemPayload =
  | { kind: 'hymnal'; hymnalItemId: string }
  | { kind: 'asset'; assetId: string }
  | { kind: 'template'; template: ManualTextSlideData }
  | { kind: 'youtube'; video: SavedYouTubeVideo }
  | {
      kind: 'bible';
      reference: string;
      text: string;
      versionName: string;
      style: BibleStyleConfig;
    };

let activeDragPayload: DragItemPayload | null = null;

export function getActiveDragItem(): DragItemPayload | null {
  return activeDragPayload;
}

export function isPlaylistCompatibleDrag(
  payload: DragItemPayload | null,
  assetsById: Map<string, Asset>
): boolean {
  if (!payload) return true;
  if (payload.kind === 'hymnal' || payload.kind === 'youtube') return true;
  if (payload.kind === 'asset') {
    const a = assetsById.get(payload.assetId);
    return !!a && (a.mediaType === 'audio' || a.mediaType === 'video');
  }
  // Templates, ideals text, and Bible verses are never valid for Lista musical
  return false;
}

export function startDragItem(e: React.DragEvent, payload: DragItemPayload, label?: string): void {
  activeDragPayload = payload;
  const serialized = JSON.stringify(payload);
  try {
    e.dataTransfer.setData(JA_DRAG_MIME, serialized);
    e.dataTransfer.setData('text/plain', `JA_DRAG:${serialized}`);
    e.dataTransfer.effectAllowed = 'copy';
  } catch {
    // ignore browser restrictions
  }
  if (label && e.currentTarget instanceof HTMLElement) {
    e.currentTarget.setAttribute('data-dragging', 'true');
  }
}

export function endDragItem(e: React.DragEvent): void {
  activeDragPayload = null;
  if (e.currentTarget instanceof HTMLElement) {
    e.currentTarget.removeAttribute('data-dragging');
  }
}

export function hasDragItem(e: React.DragEvent): boolean {
  const types = Array.from(e.dataTransfer.types ?? []);
  return types.includes(JA_DRAG_MIME) || types.includes('text/plain');
}

export function readDragItem(e: React.DragEvent): DragItemPayload | null {
  try {
    const raw = e.dataTransfer.getData(JA_DRAG_MIME);
    if (raw) return JSON.parse(raw) as DragItemPayload;
    const text = e.dataTransfer.getData('text/plain');
    if (text && text.startsWith('JA_DRAG:')) {
      return JSON.parse(text.slice('JA_DRAG:'.length)) as DragItemPayload;
    }
  } catch {
    return null;
  }
  return null;
}
