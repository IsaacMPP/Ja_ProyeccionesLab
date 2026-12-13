import React, { useEffect, useState } from 'react';
import type { LiveState } from '../shared/types';
import { SceneRenderer } from './SceneRenderer';
import jaLogoOficial from '../renderer/assets/ja-logo-oficial.png';

/**
 * Multi-Output Public Window.
 * Each physical/auxiliary monitor reads ONLY its own `OutputState` via `?outputId=...`.
 * Principal emits audio (`!output.muted`); Auxiliaries are silent by default!
 */
export const ProjectionApp: React.FC = () => {
  const [liveState, setLiveState] = useState<LiveState | null>(null);
  const [audioOutputDeviceId, setAudioOutputDeviceId] = useState('default');

  // Parse outputId robustly (handles both clean ?outputId=... and any accidental leading ?)
  const rawSearch = window.location.search.replace(/^\?+/, '?');
  const outputId = new URLSearchParams(rawSearch).get('outputId') || '';

  useEffect(() => {
    window.jaProyecciones.getLiveState().then(setLiveState);
    window.jaProyecciones.getSettings().then((s) => setAudioOutputDeviceId(s.audioOutputDeviceId));
    const unsub = window.jaProyecciones.onLiveStateChanged(setLiveState);
    const unsubData = window.jaProyecciones.onDataChanged((reason) => {
      if (reason === 'settings') {
        void window.jaProyecciones.getSettings().then((s) => setAudioOutputDeviceId(s.audioOutputDeviceId));
      }
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && outputId) {
        window.jaProyecciones.closeOutputWindow(outputId);
        return;
      }
      // Wireless presentation clicker & arrow keys even if Windows focus is on the projection window!
      if (
        e.key === 'PageDown' ||
        e.key === 'ArrowRight' ||
        e.key === 'ArrowDown' ||
        e.key === ' '
      ) {
        e.preventDefault();
        void window.jaProyecciones.stepLivePresentation({ outputId, direction: 'next' });
      } else if (e.key === 'PageUp' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        void window.jaProyecciones.stepLivePresentation({ outputId, direction: 'prev' });
      } else if (e.key === 'Home') {
        e.preventDefault();
        void window.jaProyecciones.stepLivePresentation({ outputId, direction: 'first' });
      } else if (e.key === 'End') {
        e.preventDefault();
        void window.jaProyecciones.stepLivePresentation({ outputId, direction: 'last' });
      } else if ((e.key === 'b' || e.key === 'B' || e.key === '.' || e.key === 'F10') && outputId) {
        e.preventDefault();
        void window.jaProyecciones.setOutputAction(outputId, { type: 'toggle-black' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      unsub();
      unsubData();
      window.removeEventListener('keydown', onKey);
    };
  }, [outputId]);

  const myOutput =
    liveState?.outputs.find((o) => o.id === outputId) ??
    liveState?.outputs.find((o) => o.role === 'principal') ??
    null;
  const mySession =
    myOutput?.sessionId && liveState ? liveState.sessions[myOutput.sessionId] ?? null : null;
  const logoUrl = myOutput?.logoAssetId
    ? `ja-media://asset/${encodeURIComponent(myOutput.logoAssetId)}`
    : jaLogoOficial;
  const idleBackgroundUrl = myOutput?.idleBackgroundAssetId
    ? `ja-media://asset/${encodeURIComponent(myOutput.idleBackgroundAssetId)}`
    : null;

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        background: '#000',
        overflow: 'hidden',
        cursor: myOutput?.isLocalProgram ? 'default' : 'none',
        userSelect: 'none',
      }}
    >
      <SceneRenderer
        scene={myOutput?.scene ?? null}
        isBlack={myOutput?.isBlack ?? false}
        isFrozen={myOutput?.isFrozen ?? false}
        frozenSnapshotUrl={myOutput?.frozenSnapshotUrl ?? null}
        frozenScene={myOutput?.frozenScene ?? null}
        frozenTextCleared={myOutput?.frozenTextCleared ?? false}
        frozenShowLogoOverlay={myOutput?.frozenShowLogoOverlay ?? false}
        frozenIsBlack={myOutput?.frozenIsBlack ?? false}
        textCleared={myOutput?.textCleared ?? false}
        showLogoOverlay={myOutput?.showLogoOverlay ?? false}
        logoUrl={logoUrl}
        logoFallbackUrl={jaLogoOficial}
        logoMediaType={myOutput?.logoAssetId ? (myOutput.logoMediaType ?? 'image') : 'image'}
        idleBackgroundUrl={idleBackgroundUrl}
        idleBackgroundMediaType={myOutput?.idleBackgroundMediaType ?? 'image'}
        identifyLabel={
          myOutput?.identifyOverlay
            ? `${myOutput.label} · ${myOutput.role.toUpperCase()} (${myOutput.width}×${myOutput.height})`
            : null
        }
        isPublicOutput={true}
        outputMuted={myOutput?.muted ?? true}
        outputVolume={myOutput?.volume ?? 1}
        outputLoop={myOutput?.loop ?? false}
        transitionMs={myOutput?.transitionMs ?? liveState?.transitionMs ?? 200}
        session={mySession}
        masterVolume={liveState?.masterVolume ?? 0.9}
        audioOutputDeviceId={audioOutputDeviceId}
        onSessionProgress={(data) => {
          if (outputId) window.jaProyecciones.reportOutputProgress(outputId, data);
        }}
      />
    </div>
  );
};
