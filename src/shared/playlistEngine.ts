import type { Playlist, PlaylistEntry, PlaylistMode, PlaylistRuntimeState } from './types';

export interface PlaylistStepResult {
  nextEntry: PlaylistEntry | null;
  nextPlayedInRound: string[];
  action: 'none' | 'prepare-only' | 'publish-and-play' | 'stop';
  reason?: string;
}

export function createInitialPlaylistRuntime(): PlaylistRuntimeState {
  return {
    activePlaylistId: null,
    activeEntryId: null,
    playing: false,
    runToken: 1,
    playedIdsInShuffleRound: [],
    lastStatusMessage: null,
  };
}

/**
 * Picks the next entry according to the 4 mutually exclusive playlist modes (Section 9, T17):
 * - normal: advances sequentially, stops after last item
 * - repeat-list: wraps from last to first
 * - repeat-one: stays on current entry on EOF; manual Next still advances!
 * - shuffle: picks an unplayed entry within the current round without repeats; starts new round when exhausted
 */
export function resolvePlaylistStep(opts: {
  playlist: Playlist;
  runtime: PlaylistRuntimeState;
  direction: 'next' | 'prev';
  triggeredBy: 'manual' | 'eof';
  rng?: () => number;
}): PlaylistStepResult {
  const { playlist, runtime, direction, triggeredBy, rng = Math.random } = opts;
  const entries = playlist.entries;
  if (entries.length === 0) {
    return { nextEntry: null, nextPlayedInRound: [], action: 'stop', reason: 'La lista está vacía.' };
  }

  const currentIdx = entries.findIndex((e) => e.id === runtime.activeEntryId);
  const mode: PlaylistMode = playlist.mode;

  // On EOF, respect repeat-one and autoNext (manual stepping always works even in repeat-one!)
  if (triggeredBy === 'eof') {
    if (!playlist.autoNext && mode !== 'repeat-one') {
      return {
        nextEntry: null,
        nextPlayedInRound: runtime.playedIdsInShuffleRound,
        action: 'none',
        reason: 'autoNext desactivado: permanece en la entrada actual.',
      };
    }

    if (mode === 'repeat-one' && currentIdx >= 0) {
      return {
        nextEntry: entries[currentIdx],
        nextPlayedInRound: runtime.playedIdsInShuffleRound,
        action: playlist.autoPublish ? 'publish-and-play' : 'prepare-only',
        reason: 'Repetir canción.',
      };
    }
  }

  if (mode === 'shuffle' && direction === 'next') {
    const playedSet = new Set(runtime.playedIdsInShuffleRound);
    if (runtime.activeEntryId) playedSet.add(runtime.activeEntryId);

    let remaining = entries.filter((e) => !playedSet.has(e.id));
    let nextRoundList = Array.from(playedSet);

    if (remaining.length === 0) {
      // New shuffle round avoiding immediate repeat if > 1 entries
      remaining =
        entries.length > 1
          ? entries.filter((e) => e.id !== runtime.activeEntryId)
          : [...entries];
      nextRoundList = [];
    }

    const pickIdx = Math.floor(rng() * remaining.length);
    const chosen = remaining[Math.max(0, Math.min(remaining.length - 1, pickIdx))];
    return {
      nextEntry: chosen,
      nextPlayedInRound: [...nextRoundList, chosen.id],
      action:
        triggeredBy === 'manual'
          ? 'prepare-only'
          : playlist.autoPublish
            ? 'publish-and-play'
            : 'prepare-only',
    };
  }

  // Sequential normal / repeat-list / manual prev
  let targetIdx: number;
  if (currentIdx < 0) {
    targetIdx = 0;
  } else if (direction === 'next') {
    if (currentIdx + 1 < entries.length) {
      targetIdx = currentIdx + 1;
    } else if (mode === 'repeat-list' || triggeredBy === 'manual') {
      targetIdx = 0;
    } else {
      return {
        nextEntry: null,
        nextPlayedInRound: runtime.playedIdsInShuffleRound,
        action: 'stop',
        reason: 'Fin de la lista en modo Normal.',
      };
    }
  } else {
    targetIdx = currentIdx > 0 ? currentIdx - 1 : entries.length - 1;
  }

  const chosen = entries[targetIdx];
  return {
    nextEntry: chosen,
    nextPlayedInRound: runtime.playedIdsInShuffleRound,
    action:
      triggeredBy === 'manual'
        ? 'prepare-only'
        : playlist.autoPublish
          ? 'publish-and-play'
          : 'prepare-only',
  };
}

/**
 * Validates whether an automatic EOF publication is safe to execute (Section 9, T18, T19).
 * Cancels if token changed, playlist changed, entry changed, or any target output is frozen/disconnected/operator.
 */
export function canExecuteAutoPublish(opts: {
  playlist: Playlist;
  expectedRunToken: number;
  currentRuntime: PlaylistRuntimeState;
  availableOutputMap: Map<string, { connected: boolean; isFrozen: boolean; role: string }>;
}): { allowed: boolean; reason?: string } {
  const { playlist, expectedRunToken, currentRuntime, availableOutputMap } = opts;

  if (!playlist.autoPublish) {
    return { allowed: false, reason: 'Publicación automática desactivada (solo prepara siguiente).' };
  }
  if (currentRuntime.runToken !== expectedRunToken) {
    return { allowed: false, reason: 'Cancelado: la cola cambió o se detuvo durante la carga (token obsoleto).' };
  }
  if (currentRuntime.activePlaylistId !== playlist.id) {
    return { allowed: false, reason: 'Cancelado: se cambió la lista activa.' };
  }
  if (playlist.targetOutputIds.length === 0) {
    return { allowed: false, reason: 'Cancelado: la lista no tiene destinos aprobados seleccionados.' };
  }

  for (const outId of playlist.targetOutputIds) {
    const out = availableOutputMap.get(outId);
    if (!out || !out.connected) {
      return { allowed: false, reason: `Cancelado: el destino ${outId} está desconectado.` };
    }
    if (out.role === 'operator') {
      return { allowed: false, reason: 'Cancelado: protección de pantalla del operador.' };
    }
    if (out.isFrozen) {
      return { allowed: false, reason: `Cancelado: el destino ${outId} está congelado.` };
    }
  }

  return { allowed: true };
}
