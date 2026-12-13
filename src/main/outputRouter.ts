import type {
  BgmDuckPolicy,
  BibleStyleConfig,
  ChannelPlaybackState,
  DisplayInfo,
  HymnEndBehavior,
  LiveState,
  OutputRole,
  OutputState,
  PlaybackSession,
  ScenePayload,
} from '../shared/types';
import { createInitialPlaylistRuntime } from '../shared/playlistEngine';
import { generateId } from '../shared/utils';

function createIdleChannel(volume: number, loop = true): ChannelPlaybackState {
  return {
    assetId: null,
    mediaUrl: null,
    title: null,
    playing: false,
    currentTime: 0,
    duration: 0,
    volume,
    muted: false,
    loop,
    commandSeq: 0,
  };
}

export const LOCAL_REHEARSAL_OUTPUT_ID = 'out-local-rehearsal';

/**
 * Authoritative Multi-Output Router, PlaybackSession Manager, and AudioRouter (P1 + P2).
 * Enforces every invariant from Sections 3, 4, 8, and 9:
 * - T02/T03: Preview is strictly isolated; never modifies any OutputState or PlaybackSession.
 * - T04: Independent outputs; Principal is audible (`muted: false`), Auxiliaries are silent (`muted: true`).
 * - T05: Sending same video to an auxiliary while Principal plays at 0:30 joins the shared session clock without restarting Principal!
 * - T06: Operator laptop (`isPrimaryOsDisplay`) defaults to `role: 'operator'` and is NEVER auto-assigned.
 * - T09/T22: Reversible Black, Freeze, Logo overlay, Clear Text (keeps background), Clear Program (scoped to target).
 * - T16: Solo Audio channel plays MP3/WAV/local MP4 audio independently without altering any visual output.
 */
export class OutputRouter {
  private state: LiveState;
  private listeners = new Set<(state: LiveState) => void>();
  private defaultLogoAssetId: string | null;
  private defaultLogoMediaType: 'image' | 'video' | null;
  private defaultIdleBackgroundAssetId: string | null;
  private defaultIdleBackgroundMediaType: 'image' | 'video' | null;
  private hymnEndBehavior: HymnEndBehavior;
  /** AUD-02 / A-AUD-03: Tracks exact Principal video session temporarily muted by Solo Audio */
  private soloMutedPrincipalSessionId: string | null = null;

  constructor(opts: {
    displays?: DisplayInfo[];
    preferredPrincipalDisplayId?: number | null;
    transitionMs?: number;
    masterVolume?: number;
    soloAudioVolume?: number;
    bgmDuckPolicy?: BgmDuckPolicy;
    defaultLogoAssetId?: string | null;
    defaultLogoMediaType?: 'image' | 'video' | null;
    defaultIdleBackgroundAssetId?: string | null;
    defaultIdleBackgroundMediaType?: 'image' | 'video' | null;
    hymnEndBehavior?: HymnEndBehavior;
  } = {}) {
    this.defaultLogoAssetId = opts.defaultLogoAssetId ?? 'logos.ja';
    this.defaultLogoMediaType = opts.defaultLogoMediaType ?? 'image';
    this.defaultIdleBackgroundAssetId = opts.defaultIdleBackgroundAssetId ?? null;
    this.defaultIdleBackgroundMediaType = opts.defaultIdleBackgroundMediaType ?? null;
    this.hymnEndBehavior = opts.hymnEndBehavior ?? 'hold-last-frame';

    const initialOutputs = this.buildInitialOutputs(
      opts.displays ?? [],
      opts.preferredPrincipalDisplayId ?? null,
      opts.transitionMs ?? 200
    );

    const principal =
      initialOutputs.find((o) => o.role === 'principal') ??
      initialOutputs.find((o) => o.id === LOCAL_REHEARSAL_OUTPUT_ID) ??
      initialOutputs[0];

    this.state = {
      activeProgramId: null,
      selectedBlockId: null,
      selectedCueId: null,
      liveBlockId: null,
      liveCueId: null,
      previewScene: null,
      inspectedOutputId: principal?.id ?? LOCAL_REHEARSAL_OUTPUT_ID,
      selectedTargetOutputIds: principal && principal.role !== 'operator' ? [principal.id] : [],
      outputs: initialOutputs,
      sessions: {},
      soloAudioChannel: createIdleChannel(opts.soloAudioVolume ?? 0.7, true),
      bgmDuckPolicy: opts.bgmDuckPolicy ?? 'duck',
      bgmDuckingActive: false,
      masterVolume: opts.masterVolume ?? 0.9,
      transitionMs: opts.transitionMs ?? 200,
      rehearsalMode: false,
      outputsLocked: false,
      playlistRuntime: createInitialPlaylistRuntime(),
      displayWarning: null,
      lastError: null,
      stateVersion: 1,
    };
  }

  private buildInitialOutputs(
    displays: DisplayInfo[],
    preferredPrincipalId: number | null,
    transitionMs: number
  ): OutputState[] {
    const outputs: OutputState[] = [];
    const externals = displays.filter((d) => !d.isPrimary);

    // Choose principal strictly among external displays (NEVER auto-assign operator's primary display!)
    let chosenPrincipalDisplayId: number | null = null;
    if (externals.length > 0) {
      const prefMatch = externals.find((d) => d.id === preferredPrincipalId);
      chosenPrincipalDisplayId = prefMatch ? prefMatch.id : externals[0].id;
    }

    for (const d of displays) {
      let role: OutputRole;
      if (d.isPrimary) {
        role = 'operator';
      } else if (d.id === chosenPrincipalDisplayId) {
        role = 'principal';
      } else {
        role = 'auxiliary';
      }

      outputs.push({
        id: `out-display-${d.id}`,
        displayId: d.id,
        label: d.isPrimary ? `${d.label} (Operador)` : d.label,
        width: d.width,
        height: d.height,
        scaleFactor: d.scaleFactor,
        isPrimaryOsDisplay: d.isPrimary,
        role,
        connected: true,
        visible: false,
        identifyOverlay: false,
        windowMode: 'fullscreen',
        scene: null,
        isBlack: false,
        isFrozen: false,
        showLogoOverlay: false,
        logoAssetId: this.defaultLogoAssetId,
        logoMediaType: this.defaultLogoMediaType,
        idleBackgroundAssetId: this.defaultIdleBackgroundAssetId,
        idleBackgroundMediaType: this.defaultIdleBackgroundMediaType,
        textCleared: false,
        transitionMs,
        muted: role !== 'principal', // ONLY Principal emits audio by default (T04)
        volume: 1.0,
        loop: false,
        sessionId: null,
        lastError: null,
      });
    }

    // CORE-04: Always offer "Programa local · sin emisión externa" when no external monitors are connected.
    // It uses displayId: null and isLocalProgram: true so it NEVER counts as a physical projector!
    if (externals.length === 0) {
      outputs.push({
        id: LOCAL_REHEARSAL_OUTPUT_ID,
        displayId: null,
        label: 'Programa local · sin emisión externa',
        width: 1280,
        height: 720,
        scaleFactor: 1,
        isPrimaryOsDisplay: false,
        isLocalProgram: true,
        role: 'principal',
        connected: true,
        visible: false,
        identifyOverlay: false,
        windowMode: 'rehearsal-window',
        scene: null,
        isBlack: false,
        isFrozen: false,
        showLogoOverlay: false,
        logoAssetId: this.defaultLogoAssetId,
        logoMediaType: this.defaultLogoMediaType,
        idleBackgroundAssetId: this.defaultIdleBackgroundAssetId,
        idleBackgroundMediaType: this.defaultIdleBackgroundMediaType,
        textCleared: false,
        transitionMs,
        muted: false,
        volume: 1.0,
        loop: false,
        sessionId: null,
        lastError: null,
      });
    }

    return outputs;
  }

  getState(): LiveState {
    return this.state;
  }

  subscribe(listener: (state: LiveState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private commit(patch: Partial<LiveState>): LiveState {
    this.state = {
      ...this.state,
      ...patch,
      stateVersion: this.state.stateVersion + 1,
    };
    for (const cb of this.listeners) cb(this.state);
    return this.state;
  }

  /**
   * Reconciles OS display hotplug/disconnect/rotation without losing roles, content, or hijacking operator laptop (T06, T07).
   */
  reconcileDisplays(displays: DisplayInfo[]): LiveState {
    const incomingIds = new Set(displays.map((d) => d.id));
    let warning: string | null = this.state.displayWarning;

    const updatedOutputs: OutputState[] = this.state.outputs.map((out) => {
      if (out.id === LOCAL_REHEARSAL_OUTPUT_ID) return out;
      if (out.displayId === null) return out;

      const match = displays.find((d) => d.id === out.displayId);
      if (match) {
        const wasDisconnected = !out.connected;
        if (wasDisconnected && out.role === 'principal') {
          warning = `Pantalla principal reconectada (${match.label} · ${match.width}×${match.height}). Confirma para reabrir la salida y transferir contenido vigente.`;
        }
        return {
          ...out,
          width: match.width,
          height: match.height,
          scaleFactor: match.scaleFactor,
          connected: true,
        };
      }

      // Disconnected: preserve scene & role, hide window, warn operator, NEVER move to laptop!
      if (out.connected) {
        if (out.role === 'principal') {
          warning = `Se desconectó la salida principal (${out.label}). Se cerró la ventana para proteger la pantalla del operador; el resto de salidas permanece intacto.`;
        } else if (out.role === 'auxiliary') {
          warning = `Se desconectó la salida auxiliar (${out.label}). La salida principal continúa sin interrupción.`;
        }
      }
      return {
        ...out,
        connected: false,
        visible: false,
      };
    });

    // Add newly plugged external displays: first becomes principal if none connected, remaining become auxiliary
    const existingDisplayIds = new Set(
      updatedOutputs.filter((o) => o.id !== LOCAL_REHEARSAL_OUTPUT_ID).map((o) => o.displayId)
    );
    let hasConnectedPrincipal = updatedOutputs.some(
      (o) => o.id !== LOCAL_REHEARSAL_OUTPUT_ID && o.role === 'principal' && o.connected
    );

    for (const d of displays) {
      if (!existingDisplayIds.has(d.id)) {
        let role: OutputRole;
        if (d.isPrimary) {
          role = 'operator';
        } else if (!hasConnectedPrincipal) {
          role = 'principal';
          hasConnectedPrincipal = true;
        } else {
          role = 'auxiliary';
        }

        updatedOutputs.push({
          id: `out-display-${d.id}`,
          displayId: d.id,
          label: d.isPrimary ? `${d.label} (Operador)` : d.label,
          width: d.width,
          height: d.height,
          scaleFactor: d.scaleFactor,
          isPrimaryOsDisplay: d.isPrimary,
          role,
          connected: true,
          visible: false,
          identifyOverlay: false,
          windowMode: 'fullscreen',
          scene: null,
          isBlack: false,
          isFrozen: false,
          showLogoOverlay: false,
          logoAssetId: this.defaultLogoAssetId,
          logoMediaType: this.defaultLogoMediaType,
          idleBackgroundAssetId: this.defaultIdleBackgroundAssetId,
          idleBackgroundMediaType: this.defaultIdleBackgroundMediaType,
          textCleared: false,
          transitionMs: this.state.transitionMs,
          muted: role !== 'principal',
          volume: 1.0,
          loop: false,
          sessionId: null,
          lastError: null,
        });
      }
    }

    // Ensure out-local-rehearsal never duplicates the 'principal' role when a real physical principal is connected,
    // and automatically falls back to 'principal' if all physical projectors disconnect.
    const hasPhysicalPrincipal = updatedOutputs.some(
      (o) => o.id !== LOCAL_REHEARSAL_OUTPUT_ID && o.role === 'principal' && o.connected
    );
    const normalizedOutputs = updatedOutputs.map((o) => {
      if (o.id !== LOCAL_REHEARSAL_OUTPUT_ID) return o;
      if (hasPhysicalPrincipal && o.role === 'principal') {
        return { ...o, role: 'auxiliary' as OutputRole, muted: true };
      }
      if (!hasPhysicalPrincipal && o.role !== 'principal') {
        return { ...o, role: 'principal' as OutputRole, muted: false };
      }
      return o;
    });

    // Keep incomingIds used cleanly
    void incomingIds;
    return this.commit({ outputs: normalizedOutputs, displayWarning: warning });
  }

  setSelection(patch: {
    activeProgramId?: string | null;
    selectedBlockId?: string | null;
    selectedCueId?: string | null;
  }): LiveState {
    return this.commit({
      activeProgramId:
        patch.activeProgramId !== undefined ? patch.activeProgramId : this.state.activeProgramId,
      selectedBlockId:
        patch.selectedBlockId !== undefined ? patch.selectedBlockId : this.state.selectedBlockId,
      selectedCueId:
        patch.selectedCueId !== undefined ? patch.selectedCueId : this.state.selectedCueId,
    });
  }

  /** Strictly private draft update — NEVER modifies any output or session (T02, T03) */
  setPreviewScene(scene: ScenePayload | null): LiveState {
    return this.commit({ previewScene: scene, lastError: null });
  }

  /** Inspecting an output changes supervisor monitor ONLY — never changes Principal role or content (Section 4) */
  inspectOutput(outputId: string): LiveState {
    const exists = this.state.outputs.some((o) => o.id === outputId);
    if (!exists) return this.state;
    return this.commit({ inspectedOutputId: outputId });
  }

  setSelectedTargetOutputs(targetIds: string[]): LiveState {
    const valid = targetIds.filter((id) => {
      const o = this.state.outputs.find((out) => out.id === id);
      return o && o.role !== 'operator';
    });
    return this.commit({ selectedTargetOutputIds: valid });
  }

  /**
   * Explicitly publishes a scene to validated target output(s) (T02, T04, T05, T09).
   * - If same video mediaUrl is already active on another output (e.g. Principal at 0:30),
   *   joining output shares that PlaybackSession clock WITHOUT restarting Principal (T05)!
   * - Switching from Bible to Video automatically clears residual textCleared/Bible layer (T09).
   */
  publishToOutputs(opts?: {
    scene?: ScenePayload;
    targetOutputIds?: string[];
    transitionMs?: number;
    blockId?: string | null;
    cueId?: string | null;
  }): LiveState {
    const targetScene = opts?.scene ?? this.state.previewScene;
    if (!targetScene) {
      return this.commit({ lastError: 'No hay ningún recurso preparado en Vista Previa para emitir.' });
    }
    if (this.state.rehearsalMode) {
      return this.commit({
        previewScene: targetScene,
        lastError: 'Modo ensayo activo: las salidas públicas permanecen intactas.',
      });
    }

    const requestedTargets =
      opts?.targetOutputIds && opts.targetOutputIds.length > 0
        ? opts.targetOutputIds
        : this.state.selectedTargetOutputIds.length > 0
          ? this.state.selectedTargetOutputIds
          : (() => {
              // CORE-04: If physical projection monitors exist and NONE is marked, NEVER silently fall back!
              const hasPhysicalProjection = this.state.outputs.some(
                (o) => !o.isLocalProgram && o.role !== 'operator' && o.connected
              );
              if (hasPhysicalProjection) return [];
              const localOut = this.state.outputs.find((o) => o.isLocalProgram);
              return localOut ? [localOut.id] : [];
            })();

    // CORE-03 / A-CORE-04: When outputsLocked is ON, block physical output publications cleanly
    const allowedTargetIds: string[] = [];
    const blockedReasons: string[] = [];

    for (const id of requestedTargets) {
      const out = this.state.outputs.find((o) => o.id === id);
      if (!out) continue;
      if (out.role === 'operator') {
        blockedReasons.push(`«${out.label}» está protegida como pantalla del operador.`);
        continue;
      }
      if (this.state.outputsLocked && !out.isLocalProgram) {
        blockedReasons.push(`Salidas bloqueadas: «${out.label}» no recibe emisiones hasta desbloquear.`);
        continue;
      }
      // Note: When out.isFrozen is true, publishing is intentionally ALLOWED so the new scene/video
      // loads and plays behind the frozen visual layer (with audible audio + mute toggle) until unfrozen!
      allowedTargetIds.push(id);
    }

    if (allowedTargetIds.length === 0) {
      return this.commit({
        lastError:
          blockedReasons.join(' ') ||
          'Marca al menos una pantalla destino o elige «Programa local» para ensayar.',
      });
    }

    const effectiveMediaUrl =
      targetScene.mediaUrl ||
      (targetScene.type === 'youtube' ? targetScene.youtube?.embedUrl : undefined);
    const isMediaWithClock =
      ((targetScene.type === 'asset-video' || targetScene.type === 'asset-audio') &&
        Boolean(effectiveMediaUrl)) ||
      (targetScene.type === 'youtube' && Boolean(targetScene.youtube?.videoId && effectiveMediaUrl));

    const nextSessions: Record<string, PlaybackSession> = { ...this.state.sessions };
    let assignedSessionId: string | null = null;

    if (isMediaWithClock && effectiveMediaUrl) {
      // Check if an active session already plays this EXACT mediaUrl on another output (T05: join clock at 0:30 without restarting!)
      const existingSession = Object.values(nextSessions).find(
        (s) =>
          s.mediaUrl === effectiveMediaUrl &&
          s.targetOutputIds.some((tid) => !allowedTargetIds.includes(tid))
      );

      if (existingSession) {
        // Join existing session at its current clock WITHOUT restarting Principal!
        assignedSessionId = existingSession.id;
        const mergedTargets = Array.from(
          new Set([...existingSession.targetOutputIds, ...allowedTargetIds])
        );
        nextSessions[existingSession.id] = {
          ...existingSession,
          targetOutputIds: mergedTargets,
        };
      } else {
        // Create fresh PlaybackSession starting at 0
        const newSessionId = generateId('sess');
        assignedSessionId = newSessionId;
        nextSessions[newSessionId] = {
          id: newSessionId,
          mediaUrl: effectiveMediaUrl,
          title: targetScene.label,
          playing: true,
          currentTime: 0,
          duration: 0,
          targetOutputIds: [...allowedTargetIds],
          commandSeq: 1,
          lastCommand: 'play',
          seekTarget: 0,
        };
      }
    }

    const transition = opts?.transitionMs ?? this.state.transitionMs;
    let principalPlayingAudio = false;

    const nextOutputs = this.state.outputs.map((out) => {
      if (!allowedTargetIds.includes(out.id)) {
        // Check if existing principal is still playing audible media
        if (out.role === 'principal' && out.sessionId && nextSessions[out.sessionId]?.playing && !out.muted) {
          principalPlayingAudio = true;
        }
        return out;
      }

      // Detach from any previous session
      if (out.sessionId && out.sessionId !== assignedSessionId && nextSessions[out.sessionId]) {
        const prevSess = nextSessions[out.sessionId];
        const remaining = prevSess.targetOutputIds.filter((tid) => tid !== out.id);
        if (remaining.length === 0) {
          delete nextSessions[out.sessionId];
        } else {
          nextSessions[out.sessionId] = { ...prevSess, targetOutputIds: remaining };
        }
      }

      if (out.role === 'principal' && assignedSessionId && !out.muted) {
        principalPlayingAudio = true;
      }

      return {
        ...out,
        scene: targetScene,
        isBlack: false,
        textCleared: false, // Cleanly resets text layer when publishing new scene (T09)
        transitionMs: transition,
        sessionId: assignedSessionId,
        lastError: null,
      };
    });

    // Global Solo Audio ducking ONLY triggered by audible Principal output, NEVER by a muted auxiliary (Section 8)
    let nextSolo = { ...this.state.soloAudioChannel };
    let nextDucking = false;
    if (principalPlayingAudio && nextSolo.playing) {
      if (this.state.bgmDuckPolicy === 'pause') {
        nextSolo = {
          ...nextSolo,
          playing: false,
          commandSeq: nextSolo.commandSeq + 1,
          lastCommand: 'pause',
        };
      } else if (this.state.bgmDuckPolicy === 'duck') {
        nextDucking = true;
      }
    }

    return this.commit({
      outputs: nextOutputs,
      sessions: nextSessions,
      soloAudioChannel: nextSolo,
      bgmDuckingActive: nextDucking,
      liveBlockId: opts?.blockId !== undefined ? opts.blockId : this.state.liveBlockId,
      liveCueId: opts?.cueId !== undefined ? opts.cueId : this.state.liveCueId,
      lastError: blockedReasons.length > 0 ? blockedReasons.join(' ') : null,
    });
  }

  /**
   * Explicit B -> A / A -> B content transfer between outputs (Section 4).
   */
  transferOutputContent(sourceOutputId: string, targetOutputId: string): LiveState {
    const src = this.state.outputs.find((o) => o.id === sourceOutputId);
    const dst = this.state.outputs.find((o) => o.id === targetOutputId);
    if (!src || !dst) return this.commit({ lastError: 'Salida origen o destino no encontrada.' });
    if (dst.role === 'operator') {
      return this.commit({ lastError: 'No se puede transferir contenido a la pantalla protegida del operador.' });
    }
    if (!src.scene) {
      return this.commit({ lastError: `«${src.label}» no tiene contenido activo para transferir.` });
    }
    return this.publishToOutputs({ scene: src.scene, targetOutputIds: [targetOutputId] });
  }

  setOutputAction(
    outputId: string,
    action:
      | { type: 'toggle-black'; force?: boolean }
      | { type: 'toggle-freeze'; force?: boolean; frozenSnapshotUrl?: string | null }
      | { type: 'toggle-logo'; force?: boolean; logoAssetId?: string | null }
      | { type: 'clear-text' }
      | { type: 'clear-program' }
      | { type: 'set-visible'; visible: boolean }
      | { type: 'set-identify'; active: boolean }
      | { type: 'set-role'; role: OutputRole }
      | { type: 'set-mute'; muted: boolean }
      | { type: 'set-volume'; volume: number }
      | { type: 'set-loop'; loop: boolean }
  ): LiveState {
    const targetOut = this.state.outputs.find((o) => o.id === outputId);
    const isVisualEffect =
      action.type === 'toggle-black' ||
      action.type === 'toggle-freeze' ||
      action.type === 'toggle-logo' ||
      action.type === 'clear-text' ||
      action.type === 'clear-program';
    if (this.state.outputsLocked && targetOut && !targetOut.isLocalProgram && isVisualEffect) {
      return this.commit({
        lastError: 'Salidas bloqueadas: desbloquea para aplicar cambios en salidas públicas.',
      });
    }

    const nextSessions = { ...this.state.sessions };
    let nextOutputs = [...this.state.outputs];

    // If promoting a display to Principal, demote any previous Principal to Auxiliary (single Principal audio rule!)
    if (action.type === 'set-role' && action.role === 'principal') {
      nextOutputs = nextOutputs.map((o) =>
        o.role === 'principal' && o.id !== outputId
          ? { ...o, role: 'auxiliary', muted: true }
          : o
      );
    }

    nextOutputs = nextOutputs.map((out) => {
      if (out.id !== outputId) return out;

      switch (action.type) {
        case 'toggle-black':
          return { ...out, isBlack: action.force !== undefined ? action.force : !out.isBlack };
        case 'toggle-freeze': {
          const nextFrozen = action.force !== undefined ? action.force : !out.isFrozen;
          if (nextFrozen) {
            return {
              ...out,
              isFrozen: true,
              frozenSnapshotUrl: action.frozenSnapshotUrl ?? out.frozenSnapshotUrl ?? null,
              frozenScene: out.isFrozen ? (out.frozenScene ?? null) : (out.scene ?? null),
              frozenTextCleared: out.isFrozen ? Boolean(out.frozenTextCleared) : out.textCleared,
              frozenShowLogoOverlay: out.isFrozen
                ? Boolean(out.frozenShowLogoOverlay)
                : out.showLogoOverlay,
              frozenIsBlack: out.isFrozen ? Boolean(out.frozenIsBlack) : out.isBlack,
            };
          }
          return {
            ...out,
            isFrozen: false,
            frozenSnapshotUrl: null,
            frozenScene: null,
            frozenTextCleared: false,
            frozenShowLogoOverlay: false,
            frozenIsBlack: false,
          };
        }
        case 'toggle-logo':
          return {
            ...out,
            showLogoOverlay:
              action.force !== undefined ? action.force : !out.showLogoOverlay,
            logoAssetId:
              action.logoAssetId !== undefined
                ? action.logoAssetId
                : out.logoAssetId ?? this.defaultLogoAssetId,
          };
        case 'clear-text':
          // Clears ONLY text layer while preserving background/video (T09, T22)
          return { ...out, textCleared: true };
        case 'clear-program': {
          if (out.sessionId && nextSessions[out.sessionId]) {
            const s = nextSessions[out.sessionId];
            const rem = s.targetOutputIds.filter((tid) => tid !== out.id);
            if (rem.length === 0) delete nextSessions[out.sessionId];
            else nextSessions[out.sessionId] = { ...s, targetOutputIds: rem };
          }
          return {
            ...out,
            scene: null,
            isBlack: false,
            textCleared: false,
            sessionId: null,
          };
        }
        case 'set-visible':
          return { ...out, visible: action.visible };
        case 'set-identify':
          return { ...out, identifyOverlay: action.active };
        case 'set-role':
          return {
            ...out,
            role: action.role,
            muted: action.role !== 'principal',
          };
        case 'set-mute':
          return { ...out, muted: action.muted };
        case 'set-volume':
          return { ...out, volume: Math.max(0, Math.min(1, action.volume)) };
        case 'set-loop': {
          // Changing loop on a shared session detaches this output into its own clock at current time (Section 4)
          if (out.sessionId && nextSessions[out.sessionId]) {
            const shared = nextSessions[out.sessionId];
            if (shared.targetOutputIds.length > 1) {
              const detachedId = generateId('sess');
              nextSessions[out.sessionId] = {
                ...shared,
                targetOutputIds: shared.targetOutputIds.filter((tid) => tid !== out.id),
              };
              nextSessions[detachedId] = {
                ...shared,
                id: detachedId,
                targetOutputIds: [out.id],
                commandSeq: shared.commandSeq + 1,
                lastCommand: shared.playing ? 'play' : 'pause',
                seekTarget: shared.currentTime,
              };
              return { ...out, loop: action.loop, sessionId: detachedId };
            }
          }
          return { ...out, loop: action.loop };
        }
      }
    });

    const principal = nextOutputs.find((o) => o.role === 'principal');
    const principalHasAudio =
      Boolean(principal?.sessionId) &&
      Boolean(nextSessions[principal!.sessionId!]?.playing) &&
      !principal?.muted;

    return this.commit({
      outputs: nextOutputs,
      sessions: nextSessions,
      bgmDuckingActive:
        principalHasAudio &&
        this.state.soloAudioChannel.playing &&
        this.state.bgmDuckPolicy === 'duck',
      lastError: null,
    });
  }

  /**
   * Advances or rewinds a live PDF / converted PowerPoint presentation directly on output(s)
   * so wireless presentation clickers (PageDown/PageUp) & arrow keys work from ANY window/tab!
   */
  stepLivePdfPage(
    outputId: string | undefined,
    direction: 'next' | 'prev' | 'first' | 'last'
  ): LiveState {
    const targetOut =
      (outputId ? this.state.outputs.find((o) => o.id === outputId) : undefined) ??
      this.state.outputs.find((o) => o.id === this.state.inspectedOutputId) ??
      this.state.outputs.find((o) => o.role === 'principal');

    if (!targetOut || targetOut.scene?.type !== 'pdf-page' || !targetOut.scene.pdfPage) {
      return this.state;
    }

    if (this.state.outputsLocked && !targetOut.isLocalProgram) {
      return this.commit({
        lastError: 'Salidas bloqueadas: desbloquea el candado para cambiar diapositivas en vivo.',
      });
    }

    if (targetOut.isFrozen) {
      return this.commit({
        lastError: `«${targetOut.label}» está congelada; desactiva Congelar para cambiar diapositiva.`,
      });
    }

    const cur = targetOut.scene.pdfPage;
    const maxPages = cur.totalPages && cur.totalPages > 0 ? cur.totalPages : Number.MAX_SAFE_INTEGER;
    let nextPage = cur.pageNumber;
    if (direction === 'next') nextPage = Math.min(maxPages, cur.pageNumber + 1);
    else if (direction === 'prev') nextPage = Math.max(1, cur.pageNumber - 1);
    else if (direction === 'first') nextPage = 1;
    else if (direction === 'last' && cur.totalPages && cur.totalPages > 0) nextPage = cur.totalPages;

    if (nextPage === cur.pageNumber) return this.state;

    const matchingAssetId = targetOut.scene.assetId;
    const nextOutputs = this.state.outputs.map((out) => {
      if (out.role === 'operator') return out;
      if (this.state.outputsLocked && !out.isLocalProgram) return out;
      if (
        out.id !== targetOut.id &&
        !(matchingAssetId && out.scene?.type === 'pdf-page' && out.scene.assetId === matchingAssetId)
      ) {
        return out;
      }
      if (!out.scene?.pdfPage) return out;
      const totalLabel = out.scene.pdfPage.totalPages ? `/${out.scene.pdfPage.totalPages}` : '';
      return {
        ...out,
        transitionMs: this.state.transitionMs,
        scene: {
          ...out.scene,
          id: `pdf-${matchingAssetId ?? 'doc'}-p${nextPage}`,
          label: `${out.scene.pdfPage.title} (pág. ${nextPage}${totalLabel})`,
          pdfPage: {
            ...out.scene.pdfPage,
            pageNumber: nextPage,
          },
        },
      };
    });

    return this.commit({ outputs: nextOutputs, lastError: null });
  }

  controlOutputSession(
    outputId: string,
    cmd: { action: 'play' | 'pause' | 'stop' | 'restart' | 'seek'; value?: number }
  ): LiveState {
    const out = this.state.outputs.find((o) => o.id === outputId);
    if (!out?.sessionId) return this.state;
    const sess = this.state.sessions[out.sessionId];
    if (!sess) return this.state;

    const updated: PlaybackSession = { ...sess };
    switch (cmd.action) {
      case 'play':
        updated.playing = true;
        updated.commandSeq++;
        updated.lastCommand = 'play';
        break;
      case 'pause':
        updated.playing = false;
        updated.commandSeq++;
        updated.lastCommand = 'pause';
        break;
      case 'stop':
        updated.playing = false;
        updated.currentTime = 0;
        updated.seekTarget = 0;
        updated.commandSeq++;
        updated.lastCommand = 'stop';
        break;
      case 'restart':
        updated.playing = true;
        updated.currentTime = 0;
        updated.seekTarget = 0;
        updated.commandSeq++;
        updated.lastCommand = 'restart';
        break;
      case 'seek':
        updated.currentTime = Math.max(0, cmd.value ?? 0);
        updated.seekTarget = updated.currentTime;
        updated.commandSeq++;
        updated.lastCommand = 'seek';
        break;
    }

    const nextSessions = { ...this.state.sessions, [updated.id]: updated };
    const isPrincipalAudible = out.role === 'principal' && !out.muted && updated.playing;

    return this.commit({
      sessions: nextSessions,
      bgmDuckingActive:
        isPrincipalAudible &&
        this.state.soloAudioChannel.playing &&
        this.state.bgmDuckPolicy === 'duck',
    });
  }

  reportOutputSessionProgress(
    outputId: string,
    data: { sessionId: string; currentTime: number; duration: number; playing: boolean; ended?: boolean }
  ): { endedSessionId?: string } {
    const out = this.state.outputs.find((o) => o.id === outputId);
    if (!out || out.sessionId !== data.sessionId) return {};
    const sess = this.state.sessions[data.sessionId];
    if (!sess) return {};

    // Only the first/principal owner updates the authoritative session clock
    const isClockLeader =
      out.role === 'principal' || sess.targetOutputIds[0] === outputId;
    if (!isClockLeader) return {};

    const updated: PlaybackSession = {
      ...sess,
      currentTime: data.currentTime,
      duration: data.duration,
      playing: data.playing,
    };

    const shouldClearToIdleBg =
      Boolean(data.ended) &&
      this.hymnEndBehavior === 'idle-background' &&
      Boolean(this.defaultIdleBackgroundAssetId) &&
      !this.state.playlistRuntime.playing;

    const nextSessions: Record<string, PlaybackSession> = {
      ...this.state.sessions,
      [updated.id]: updated,
    };
    if (shouldClearToIdleBg) {
      delete nextSessions[updated.id];
    }

    const nextOutputs = data.ended
      ? this.hymnEndBehavior === 'black' && !this.state.playlistRuntime.playing
        ? this.state.outputs.map((o) =>
            sess.targetOutputIds.includes(o.id) ? { ...o, isBlack: true } : o
          )
        : shouldClearToIdleBg
          ? this.state.outputs.map((o) =>
              sess.targetOutputIds.includes(o.id)
                ? { ...o, scene: null, sessionId: null, isBlack: false, textCleared: false }
                : o
            )
          : this.state.outputs
      : this.state.outputs;

    this.state = {
      ...this.state,
      outputs: nextOutputs,
      sessions: nextSessions,
      bgmDuckingActive:
        data.playing &&
        out.role === 'principal' &&
        !out.muted &&
        this.state.soloAudioChannel.playing &&
        this.state.bgmDuckPolicy === 'duck',
      stateVersion: this.state.stateVersion + 1,
    };
    for (const cb of this.listeners) cb(this.state);

    return data.ended ? { endedSessionId: updated.id } : {};
  }

  // ---- SINGLE GLOBAL SOLO AUDIO CHANNEL (Section 8, T16) ----
  controlSoloAudio(cmd: {
    action:
      | 'load'
      | 'play'
      | 'pause'
      | 'stop'
      | 'restart'
      | 'seek'
      | 'volume'
      | 'mute'
      | 'loop'
      | 'duck-policy';
    assetId?: string | null;
    mediaUrl?: string | null;
    title?: string | null;
    value?: number;
    muted?: boolean;
    loop?: boolean;
    duckPolicy?: BgmDuckPolicy;
  }): LiveState {
    const ch = { ...this.state.soloAudioChannel };
    let policy = this.state.bgmDuckPolicy;

    switch (cmd.action) {
      case 'load':
        ch.assetId = cmd.assetId ?? null;
        ch.mediaUrl = cmd.mediaUrl ?? null;
        ch.title = cmd.title ?? null;
        ch.currentTime = 0;
        ch.duration = 0;
        ch.playing = true;
        ch.commandSeq++;
        ch.lastCommand = 'play';
        ch.seekTarget = 0;
        break;
      case 'play':
        if (ch.mediaUrl) {
          ch.playing = true;
          ch.commandSeq++;
          ch.lastCommand = 'play';
        }
        break;
      case 'pause':
        ch.playing = false;
        ch.commandSeq++;
        ch.lastCommand = 'pause';
        break;
      case 'stop':
        ch.playing = false;
        ch.currentTime = 0;
        ch.seekTarget = 0;
        ch.commandSeq++;
        ch.lastCommand = 'stop';
        break;
      case 'restart':
        if (ch.mediaUrl) {
          ch.playing = true;
          ch.currentTime = 0;
          ch.seekTarget = 0;
          ch.commandSeq++;
          ch.lastCommand = 'restart';
        }
        break;
      case 'seek':
        ch.currentTime = Math.max(0, cmd.value ?? 0);
        ch.seekTarget = ch.currentTime;
        ch.commandSeq++;
        ch.lastCommand = 'seek';
        break;
      case 'volume':
        ch.volume = Math.max(0, Math.min(1, cmd.value ?? ch.volume));
        break;
      case 'mute':
        ch.muted = cmd.muted !== undefined ? cmd.muted : !ch.muted;
        break;
      case 'loop':
        ch.loop = cmd.loop !== undefined ? cmd.loop : !ch.loop;
        break;
      case 'duck-policy':
        if (cmd.duckPolicy) policy = cmd.duckPolicy;
        break;
    }

    let nextOutputs = this.state.outputs;
    const principal = nextOutputs.find((o) => o.role === 'principal');
    const principalSessionId = principal?.sessionId ?? null;
    const principalPlaying =
      Boolean(principalSessionId) &&
      Boolean(this.state.sessions[principalSessionId!]?.playing);

    // AUD-02 & A-AUD-03: If Solo Audio starts while Principal video has audio and policy is 'pause' (temporary mute),
    // mute Principal video preserving image/clock; restore ONLY if same sessionId is still active when Solo Audio stops!
    if ((cmd.action === 'load' || cmd.action === 'play') && ch.playing) {
      if (principal && principalPlaying && !principal.muted && policy === 'pause') {
        this.soloMutedPrincipalSessionId = principalSessionId;
        nextOutputs = nextOutputs.map((o) =>
          o.id === principal.id ? { ...o, muted: true } : o
        );
      }
    } else if ((cmd.action === 'stop' || cmd.action === 'pause') && !ch.playing) {
      if (this.soloMutedPrincipalSessionId) {
        if (principal && principal.sessionId === this.soloMutedPrincipalSessionId) {
          nextOutputs = nextOutputs.map((o) =>
            o.id === principal.id ? { ...o, muted: false } : o
          );
        }
        // Always clear tracked session even if video changed (never revive old video session!)
        this.soloMutedPrincipalSessionId = null;
      }
    }

    const updatedPrincipal = nextOutputs.find((o) => o.role === 'principal');
    const updatedPrincipalAudible =
      Boolean(updatedPrincipal?.sessionId) &&
      Boolean(this.state.sessions[updatedPrincipal!.sessionId!]?.playing) &&
      !updatedPrincipal?.muted;

    return this.commit({
      outputs: nextOutputs,
      soloAudioChannel: ch,
      bgmDuckPolicy: policy,
      bgmDuckingActive: ch.playing && updatedPrincipalAudible && policy === 'duck',
    });
  }

  reportSoloAudioProgress(data: { currentTime: number; duration: number; playing: boolean }): void {
    this.state = {
      ...this.state,
      soloAudioChannel: {
        ...this.state.soloAudioChannel,
        currentTime: data.currentTime,
        duration: data.duration,
        playing: data.playing,
      },
    };
    for (const cb of this.listeners) cb(this.state);
  }

  stopAllAudio(): LiveState {
    const stoppedSessions: Record<string, PlaybackSession> = {};
    for (const [id, sess] of Object.entries(this.state.sessions)) {
      stoppedSessions[id] = {
        ...sess,
        playing: false,
        commandSeq: sess.commandSeq + 1,
        lastCommand: 'pause',
      };
    }
    let nextOutputs = this.state.outputs;
    if (this.soloMutedPrincipalSessionId) {
      nextOutputs = nextOutputs.map((o) =>
        o.role === 'principal' && o.sessionId === this.soloMutedPrincipalSessionId
          ? { ...o, muted: false }
          : o
      );
      this.soloMutedPrincipalSessionId = null;
    }
    return this.commit({
      outputs: nextOutputs,
      sessions: stoppedSessions,
      soloAudioChannel: {
        ...this.state.soloAudioChannel,
        playing: false,
        currentTime: 0,
        seekTarget: 0,
        commandSeq: this.state.soloAudioChannel.commandSeq + 1,
        lastCommand: 'stop',
      },
      bgmDuckingActive: false,
    });
  }

  setTransitionMs(ms: number): LiveState {
    const clamped = Math.max(0, Math.min(1200, Math.round(ms)));
    return this.commit({
      transitionMs: clamped,
      outputs: this.state.outputs.map((o) => ({ ...o, transitionMs: clamped })),
    });
  }

  setMasterVolume(vol: number): LiveState {
    return this.commit({ masterVolume: Math.max(0, Math.min(1, vol)) });
  }

  toggleRehearsalMode(force?: boolean): LiveState {
    return this.commit({
      rehearsalMode: force !== undefined ? force : !this.state.rehearsalMode,
      lastError: null,
    });
  }

  /** CORE-03 / A-CORE-04: Locks physical outputs; unlocking NEVER fires deferred emissions */
  toggleOutputsLock(force?: boolean): LiveState {
    const next = force !== undefined ? force : !this.state.outputsLocked;
    return this.commit({
      outputsLocked: next,
      lastError: next ? 'Salidas públicas bloqueadas (Vista Previa sigue disponible).' : null,
    });
  }

  /** BIB-05 / A-BIB-03: Applies visual style ONLY if the output is showing the EXACT same Bible passage */
  applyBibleStyleToOutput(outputId: string, reference: string, style: BibleStyleConfig): LiveState {
    const out = this.state.outputs.find((o) => o.id === outputId);
    if (!out) {
      return this.commit({ lastError: 'Salida no encontrada.' });
    }
    if (this.state.outputsLocked && !out.isLocalProgram) {
      return this.commit({ lastError: 'Salidas bloqueadas: desbloquea para aplicar estilo en Programa.' });
    }
    if (!out.scene || out.scene.type !== 'bible' || !out.scene.bible) {
      return this.commit({
        lastError: 'La salida seleccionada no está mostrando un versículo bíblico. Usa «Proyectar» primero.',
      });
    }
    if (out.scene.bible.reference !== reference) {
      return this.commit({
        lastError: `La salida muestra «${out.scene.bible.reference}» y Vista Previa tiene «${reference}». Usa «Proyectar» para cambiar de pasaje.`,
      });
    }
    const nextOutputs = this.state.outputs.map((o) =>
      o.id === outputId && o.scene?.bible
        ? {
            ...o,
            scene: {
              ...o.scene,
              bible: { ...o.scene.bible, style: { ...style } },
            },
          }
        : o
    );
    return this.commit({ outputs: nextOutputs, lastError: null });
  }

  updatePlaylistRuntime(patch: Partial<LiveState['playlistRuntime']>): LiveState {
    return this.commit({
      playlistRuntime: {
        ...this.state.playlistRuntime,
        ...patch,
      },
    });
  }

  setError(msg: string | null): LiveState {
    return this.commit({ lastError: msg });
  }

  setHymnEndBehavior(behavior: HymnEndBehavior): void {
    this.hymnEndBehavior = behavior;
  }

  setDefaultLogo(assetId: string | null, mediaType: 'image' | 'video' | null = 'image'): LiveState {
    this.defaultLogoAssetId = assetId;
    this.defaultLogoMediaType = assetId ? mediaType : null;
    return this.commit({
      outputs: this.state.outputs.map((o) => ({
        ...o,
        logoAssetId: assetId,
        logoMediaType: assetId ? mediaType : null,
      })),
    });
  }

  setDefaultIdleBackground(
    assetId: string | null,
    mediaType: 'image' | 'video' | null = 'image'
  ): LiveState {
    this.defaultIdleBackgroundAssetId = assetId;
    this.defaultIdleBackgroundMediaType = assetId ? mediaType : null;
    return this.commit({
      outputs: this.state.outputs.map((o) => ({
        ...o,
        idleBackgroundAssetId: assetId,
        idleBackgroundMediaType: assetId ? mediaType : null,
      })),
    });
  }

  /**
   * Transitions finished outputs cleanly back to the assigned idle background image
   * (called when a standalone video or the final track of a playlist ends).
   */
  applyEndedMediaFallback(sessionId: string): LiveState {
    if (
      this.hymnEndBehavior !== 'idle-background' ||
      !this.defaultIdleBackgroundAssetId
    ) {
      return this.state;
    }
    const hasMatch = this.state.outputs.some((o) => o.sessionId === sessionId);
    if (!hasMatch) return this.state;

    const nextSessions = { ...this.state.sessions };
    delete nextSessions[sessionId];
    const nextOutputs = this.state.outputs.map((o) =>
      o.sessionId === sessionId
        ? { ...o, scene: null, sessionId: null, isBlack: false, textCleared: false }
        : o
    );
    return this.commit({
      outputs: nextOutputs,
      sessions: nextSessions,
      bgmDuckingActive: false,
    });
  }
}
