import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { PlaybackSession, ScenePayload } from '../shared/types';
import { DEFAULT_BIBLE_STYLE } from '../shared/utils';

const LazyPdfPageCanvas = React.lazy(() =>
  import('../renderer/components/PdfPageCanvas').then((m) => ({ default: m.PdfPageCanvas }))
);

function releaseMediaElement(el: HTMLMediaElement | null): void {
  if (!el) return;
  try {
    el.pause();
    el.removeAttribute('src');
    el.load();
  } catch {
    // ignore JSDOM / detached element errors
  }
}

export interface PreviewYouTubeCommand {
  seq: number;
  action: 'play' | 'pause' | 'stop' | 'restart' | 'seek';
  value?: number;
}

/**
 * Bidirectional Official YouTube Embed Controller via YouTube IFrame postMessage API (enablejsapi=1).
 * Works cleanly under strict CSP (script-src 'self') and never reloads the iframe on mute/play/seek!
 */
export const ControlledYouTubeEmbed: React.FC<{
  videoId: string;
  embedUrl: string;
  title: string;
  isPublicOutput: boolean;
  muted: boolean;
  volume: number;
  loop: boolean;
  autoPlay: boolean;
  command?: PreviewYouTubeCommand | null;
  initialSeekSeconds?: number;
  /** Optional live clock target for gentle drift sync on muted supervisor mirrors */
  syncTimeSeconds?: number;
  disablePointer?: boolean;
  onProgress?: (data: {
    currentTime: number;
    duration: number;
    playing: boolean;
    ended?: boolean;
  }) => void;
}> = ({
  videoId,
  embedUrl,
  title,
  isPublicOutput,
  muted,
  volume,
  loop,
  autoPlay,
  command,
  initialSeekSeconds = 0,
  syncTimeSeconds,
  disablePointer = false,
  onProgress,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const initialMutedRef = useRef(muted);
  const initialAutoPlayRef = useRef(autoPlay);
  const readyRef = useRef(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const lastCmdSeqRef = useRef(-1);
  const pendingCmdRef = useRef<PreviewYouTubeCommand | null>(null);
  const stateRef = useRef({ currentTime: 0, duration: 0, playing: autoPlay });
  const loopRef = useRef(loop);
  const mutedRef = useRef(muted);
  const volumeRef = useRef(volume);
  const onProgressRef = useRef(onProgress);
  const handshakeTimerRef = useRef<number | null>(null);

  loopRef.current = loop;
  mutedRef.current = muted;
  volumeRef.current = volume;
  onProgressRef.current = onProgress;

  const postToPlayer = (payload: Record<string, unknown>) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(JSON.stringify(payload), '*');
    } catch {
      // ignore cross-window errors during teardown
    }
  };

  const sendCommand = (func: string, args: unknown[] = []) => {
    postToPlayer({ event: 'command', func, args });
  };

  const applyCommand = (cmd: PreviewYouTubeCommand) => {
    switch (cmd.action) {
      case 'play':
        sendCommand('playVideo');
        stateRef.current.playing = true;
        onProgressRef.current?.({ ...stateRef.current, playing: true });
        break;
      case 'pause':
        sendCommand('pauseVideo');
        stateRef.current.playing = false;
        onProgressRef.current?.({ ...stateRef.current, playing: false });
        break;
      case 'stop':
        sendCommand('pauseVideo');
        sendCommand('seekTo', [0, true]);
        stateRef.current.playing = false;
        stateRef.current.currentTime = 0;
        onProgressRef.current?.({ ...stateRef.current, currentTime: 0, playing: false });
        break;
      case 'restart':
        sendCommand('seekTo', [0, true]);
        sendCommand('playVideo');
        stateRef.current.playing = true;
        stateRef.current.currentTime = 0;
        onProgressRef.current?.({ ...stateRef.current, currentTime: 0, playing: true });
        break;
      case 'seek': {
        const target = Math.max(0, cmd.value ?? 0);
        sendCommand('seekTo', [target, true]);
        stateRef.current.currentTime = target;
        onProgressRef.current?.({ ...stateRef.current, currentTime: target });
        break;
      }
    }
  };

  // Build stable embed URL once per videoId so mute/play/pause NEVER reloads the iframe!
  const iframeSrc = useMemo(() => {
    try {
      const u = new URL(embedUrl);
      u.searchParams.set('enablejsapi', '1');
      u.searchParams.set('rel', '0');
      u.searchParams.set('playsinline', '1');
      u.searchParams.set('modestbranding', '1');
      u.searchParams.set('autoplay', initialAutoPlayRef.current ? '1' : '0');
      u.searchParams.set('mute', initialMutedRef.current ? '1' : '0');
      u.searchParams.set('controls', isPublicOutput ? '0' : '1');
      if (initialSeekSeconds > 1) {
        u.searchParams.set('start', String(Math.floor(initialSeekSeconds)));
      }
      return u.toString();
    } catch {
      const sep = embedUrl.includes('?') ? '&' : '?';
      return `${embedUrl}${sep}enablejsapi=1&autoplay=${initialAutoPlayRef.current ? 1 : 0}&mute=${initialMutedRef.current ? 1 : 0}&controls=${isPublicOutput ? 0 : 1}`;
    }
  }, [videoId, embedUrl, isPublicOutput]);

  useEffect(() => {
    readyRef.current = false;
    setIframeLoaded(false);
    lastCmdSeqRef.current = command?.seq ?? -1;
    pendingCmdRef.current = null;
    stateRef.current = { currentTime: 0, duration: 0, playing: initialAutoPlayRef.current };

    const onMessage = (evt: MessageEvent) => {
      if (!iframeRef.current || evt.source !== iframeRef.current.contentWindow) return;
      let data: Record<string, unknown> | null = null;
      if (typeof evt.data === 'string') {
        try {
          data = JSON.parse(evt.data) as Record<string, unknown>;
        } catch {
          return;
        }
      } else if (evt.data && typeof evt.data === 'object') {
        data = evt.data as Record<string, unknown>;
      }
      if (!data) return;

      const eventName = data.event;
      if (eventName === 'onReady' || eventName === 'initialDelivery') {
        if (!readyRef.current) {
          readyRef.current = true;
          setIframeLoaded(true);
          if (handshakeTimerRef.current !== null) {
            window.clearInterval(handshakeTimerRef.current);
            handshakeTimerRef.current = null;
          }
          sendCommand('setVolume', [Math.round(Math.max(0, Math.min(1, volumeRef.current)) * 100)]);
          if (mutedRef.current) sendCommand('mute');
          else sendCommand('unMute');
          if (pendingCmdRef.current) {
            const p = pendingCmdRef.current;
            pendingCmdRef.current = null;
            applyCommand(p);
          } else if (initialAutoPlayRef.current) {
            sendCommand('playVideo');
          }
        }
      }

      if (
        (eventName === 'infoDelivery' || eventName === 'initialDelivery') &&
        data.info &&
        typeof data.info === 'object'
      ) {
        const info = data.info as Record<string, unknown>;
        let changed = false;
        let ended = false;

        if (typeof info.currentTime === 'number' && Number.isFinite(info.currentTime)) {
          stateRef.current.currentTime = info.currentTime;
          changed = true;
        }
        if (typeof info.duration === 'number' && Number.isFinite(info.duration) && info.duration > 0) {
          stateRef.current.duration = info.duration;
          changed = true;
        }
        if (typeof info.playerState === 'number') {
          if (info.playerState === 1) {
            stateRef.current.playing = true;
            changed = true;
          } else if (info.playerState === 2 || info.playerState === 5 || info.playerState === -1) {
            stateRef.current.playing = false;
            changed = true;
          } else if (info.playerState === 0) {
            if (loopRef.current) {
              sendCommand('seekTo', [0, true]);
              sendCommand('playVideo');
              stateRef.current.currentTime = 0;
              stateRef.current.playing = true;
              changed = true;
            } else {
              stateRef.current.playing = false;
              ended = true;
              changed = true;
            }
          }
        }
        if (changed) {
          onProgressRef.current?.({
            currentTime: stateRef.current.currentTime,
            duration: stateRef.current.duration,
            playing: stateRef.current.playing,
            ended,
          });
        }
      }
    };

    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (handshakeTimerRef.current !== null) {
        window.clearInterval(handshakeTimerRef.current);
        handshakeTimerRef.current = null;
      }
    };
  }, [videoId]);

  // Sync mute & volume without reloading iframe
  useEffect(() => {
    if (!readyRef.current) return;
    if (muted) {
      sendCommand('mute');
    } else {
      sendCommand('unMute');
      sendCommand('setVolume', [Math.round(Math.max(0, Math.min(1, volume)) * 100)]);
    }
  }, [muted, volume]);

  // Sync play/pause/stop/seek commands
  useEffect(() => {
    if (!command || command.seq === lastCmdSeqRef.current) return;
    lastCmdSeqRef.current = command.seq;
    if (!readyRef.current) {
      pendingCmdRef.current = command;
    }
    applyCommand(command);
  }, [command?.seq, command?.action, command?.value]);

  // Gentle drift correction for muted supervisor Program mirrors (avoids re-buffering on tiny jitter)
  useEffect(() => {
    if (!readyRef.current || typeof syncTimeSeconds !== 'number' || !Number.isFinite(syncTimeSeconds)) {
      return;
    }
    const drift = Math.abs(stateRef.current.currentTime - syncTimeSeconds);
    if (drift > 2.5) {
      sendCommand('seekTo', [Math.max(0, syncTimeSeconds), true]);
      stateRef.current.currentTime = syncTimeSeconds;
    }
  }, [syncTimeSeconds]);

  const handleIframeLoad = () => {
    setIframeLoaded(true);
    const handshake = () => {
      postToPlayer({ event: 'listening', id: 1, channel: 'widget' });
      sendCommand('addEventListener', ['onStateChange']);
    };
    handshake();
    if (handshakeTimerRef.current !== null) {
      window.clearInterval(handshakeTimerRef.current);
    }
    let attempts = 0;
    handshakeTimerRef.current = window.setInterval(() => {
      attempts++;
      if (readyRef.current || attempts >= 16) {
        if (handshakeTimerRef.current !== null) {
          window.clearInterval(handshakeTimerRef.current);
          handshakeTimerRef.current = null;
        }
        return;
      }
      handshake();
    }, 180);
  };

  const thumbUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  return (
    <div style={{ width: '100%', height: '100%', background: '#000', position: 'relative', overflow: 'hidden' }}>
      {!iframeLoaded && (
        <img
          src={thumbUrl}
          alt={title}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: 0.72,
            pointerEvents: 'none',
          }}
        />
      )}
      <iframe
        key={videoId}
        ref={iframeRef}
        src={iframeSrc}
        title={title}
        onLoad={handleIframeLoad}
        referrerPolicy="strict-origin-when-cross-origin"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          height: '100%',
          border: 'none',
          display: 'block',
          pointerEvents: isPublicOutput || disablePointer ? 'none' : 'auto',
        }}
      />
    </div>
  );
};

/** CAP-02: Real live desktop/window stream renderer (silenced by default, detects closed/lost source) */
const LiveCaptureVideo: React.FC<{
  sourceId: string;
  sourceName: string;
  fallbackThumb?: string;
  aspectFit: 'contain' | 'cover';
}> = ({ sourceId, sourceName, fallbackThumb, aspectFit }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [signalError, setSignalError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;
    setSignalError(null);

    const start = async () => {
      try {
        const constraints = {
          audio: false,
          video: {
            mandatory: {
              chromeMediaSource: 'desktop',
              chromeMediaSourceId: sourceId,
            },
          },
        } as unknown as MediaStreamConstraints;
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const track = stream.getVideoTracks()[0];
        if (track) {
          track.onended = () => {
            if (active) setSignalError(`Señal perdida: «${sourceName}» se cerró o dejó de compartir.`);
          };
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        if (active) {
          setSignalError(
            `No se pudo capturar «${sourceName}»: ${err instanceof Error ? err.message : 'permiso o ventana no disponible'}`
          );
        }
      }
    };

    void start();
    return () => {
      active = false;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [sourceId, sourceName]);

  if (signalError) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: '#071B35',
          color: '#FDE68A',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '6%',
          textAlign: 'center',
          gap: 8,
        }}
      >
        {fallbackThumb && (
          <img
            src={fallbackThumb}
            alt={sourceName}
            style={{ maxWidth: '42%', maxHeight: '42%', opacity: 0.35, borderRadius: 6 }}
          />
        )}
        <div style={{ fontWeight: 700, fontSize: 'clamp(11px, 2.2cqw, 20px)' }}>Señal de captura interrumpida</div>
        <div style={{ fontSize: 'clamp(9px, 1.5cqw, 14px)', color: '#CBD5E1' }}>{signalError}</div>
      </div>
    );
  }

  return (
    <video
      ref={videoRef}
      muted
      autoPlay
      playsInline
      style={{
        width: '100%',
        height: '100%',
        objectFit: aspectFit,
        background: '#000',
        display: 'block',
      }}
    />
  );
};

interface SceneRendererProps {
  scene: ScenePayload | null;
  isBlack?: boolean;
  isFrozen?: boolean;
  frozenSnapshotUrl?: string | null;
  frozenScene?: ScenePayload | null;
  frozenTextCleared?: boolean;
  frozenShowLogoOverlay?: boolean;
  frozenIsBlack?: boolean;
  textCleared?: boolean;
  showLogoOverlay?: boolean;
  logoUrl?: string | null;
  logoFallbackUrl?: string | null;
  logoMediaType?: 'image' | 'video' | null;
  idleBackgroundUrl?: string | null;
  idleBackgroundMediaType?: 'image' | 'video' | null;
  identifyLabel?: string | null;
  /** True ONLY in real public output windows; false in Preview & Supervisor mirror */
  isPublicOutput?: boolean;
  /** True when the inspected output's real public projection window is currently open */
  programOutputVisible?: boolean;
  /** True for private Preview monitor so user can play/seek/listen locally without touching Program (T03) */
  isPrivatePreview?: boolean;
  previewLocalMuted?: boolean;
  previewVideoRef?: React.RefObject<HTMLVideoElement | null>;
  previewYouTubeActive?: boolean;
  previewYouTubeCommand?: PreviewYouTubeCommand | null;
  onActivatePreviewYouTube?: () => void;
  onPreviewTimeUpdate?: (data: { currentTime: number; duration: number; playing: boolean }) => void;
  outputMuted?: boolean;
  outputVolume?: number;
  outputLoop?: boolean;
  transitionMs?: number;
  session?: PlaybackSession | null;
  masterVolume?: number;
  audioOutputDeviceId?: string;
  onSessionProgress?: (data: {
    sessionId: string;
    currentTime: number;
    duration: number;
    playing: boolean;
    ended?: boolean;
  }) => void;
  showSafeZones?: boolean;
}

const MINISTRY_ACCENT: Record<string, string> = {
  aventureros: '#8b1d41',
  conquistadores: '#d97706',
  gm: '#1d4ed8',
  lj: '#0369a1',
  ja: '#ca8a04',
  mm: '#db2777',
  mia: '#ea580c',
  'escuela-sabatica': '#0d9488',
  mayordomia: '#16a34a',
  'ministerio-personal': '#7c3aed',
  familia: '#0284c7',
  musica: '#9333ea',
  mexico: '#15803d',
  biblia: '#475569',
  general: '#274765',
};

function getSceneTransitionKey(scene: ScenePayload | null, idleBackgroundUrl?: string | null): string {
  if (!scene || scene.type === 'empty') {
    return idleBackgroundUrl ? `idle-bg:${idleBackgroundUrl}` : 'empty';
  }
  if (scene.type === 'pdf-page' && scene.pdfPage) {
    return `pdf:${scene.assetId ?? scene.pdfPage.pdfUrl}:p${scene.pdfPage.pageNumber}`;
  }
  if (scene.type === 'bible' && scene.bible) {
    return `bible:${scene.bible.reference}:${scene.bible.slideIndex}:${scene.bible.text.slice(0, 24)}`;
  }
  if (scene.type === 'youtube' && scene.youtube) {
    return `yt:${scene.youtube.videoId}`;
  }
  if (scene.type === 'asset-video' || scene.type === 'asset-image' || scene.type === 'asset-audio') {
    return `${scene.type}:${scene.assetId ?? scene.mediaUrl ?? scene.id}`;
  }
  return `${scene.type}:${scene.id}`;
}

const BackgroundMediaLayer: React.FC<{
  assetId: string;
  mediaType?: 'image' | 'video';
  objectFit?: 'contain' | 'cover';
  opacity?: number;
}> = ({ assetId, mediaType, objectFit = 'cover', opacity = 1 }) => {
  const [useVideo, setUseVideo] = useState(mediaType === 'video');

  useEffect(() => {
    setUseVideo(mediaType === 'video');
  }, [assetId, mediaType]);

  const src = `ja-media://asset/${encodeURIComponent(assetId)}`;
  const commonStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit,
    opacity,
    display: 'block',
  };

  if (useVideo) {
    return (
      <video
        key={`bg-vid-${assetId}`}
        src={src}
        autoPlay
        loop
        muted
        playsInline
        style={commonStyle}
      />
    );
  }

  return (
    <img
      src={src}
      alt=""
      style={commonStyle}
      onError={() => setUseVideo(true)}
    />
  );
};

const SceneLayer: React.FC<SceneRendererProps> = ({
  scene,
  textCleared = false,
  idleBackgroundUrl = null,
  idleBackgroundMediaType = 'image',
  isPublicOutput = false,
  programOutputVisible = false,
  isPrivatePreview = false,
  previewLocalMuted = true,
  previewVideoRef,
  previewYouTubeActive = false,
  previewYouTubeCommand = null,
  onActivatePreviewYouTube,
  onPreviewTimeUpdate,
  outputMuted = false,
  outputVolume = 1.0,
  outputLoop = false,
  session,
  masterVolume = 0.9,
  audioOutputDeviceId,
  onSessionProgress,
}) => {
  const internalVideoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastCommandSeqRef = useRef<number>(-1);
  const joinedSessionIdRef = useRef<string | null>(null);

  const videoRef = isPrivatePreview && previewVideoRef ? previewVideoRef : internalVideoRef;

  // Private preview mute sync (T03: strictly local, NEVER touches any output session!)
  useEffect(() => {
    if (!isPrivatePreview) return;
    const el = videoRef.current;
    if (!el) return;
    el.muted = previewLocalMuted;
    el.volume = previewLocalMuted ? 0 : 0.7;
  }, [isPrivatePreview, previewLocalMuted, videoRef, scene?.mediaUrl]);

  // Apply output audio device (setSinkId) ONLY when device or media source changes (never on timecode ticks!)
  useEffect(() => {
    if (isPrivatePreview || !isPublicOutput) return;
    const mediaEl = videoRef.current || audioRef.current;
    if (!mediaEl) return;
    const sinkEl = mediaEl as HTMLMediaElement & { setSinkId?: (id: string) => Promise<void> };
    if (typeof sinkEl.setSinkId !== 'function') return;
    const sink = audioOutputDeviceId && audioOutputDeviceId !== 'default' ? audioOutputDeviceId : '';
    sinkEl.setSinkId(sink).catch(() => {});
  }, [isPrivatePreview, isPublicOutput, audioOutputDeviceId, scene?.mediaUrl, videoRef]);

  // Synchronized Output Session playback (Principal audible, Auxiliary muted by default, late-join sync T05!)
  useEffect(() => {
    if (isPrivatePreview) return;
    const mediaEl = videoRef.current || audioRef.current;
    if (!mediaEl || !session) return;

    mediaEl.loop = outputLoop;

    if (!isPublicOutput) {
      // Supervisor mirror in operator console is ALWAYS silent!
      mediaEl.muted = true;
      mediaEl.volume = 0;
    } else {
      mediaEl.muted = outputMuted;
      mediaEl.volume = Math.max(0, Math.min(1, outputVolume * masterVolume));
    }

    // Late-joining auxiliary output syncs immediately to the active session's currentTime (T05)!
    if (joinedSessionIdRef.current !== session.id) {
      joinedSessionIdRef.current = session.id;
      lastCommandSeqRef.current = session.commandSeq;
      if (session.currentTime > 0.3 && Number.isFinite(session.currentTime)) {
        try {
          mediaEl.currentTime = session.currentTime;
        } catch {
          // will sync on loadedmetadata
        }
      }
      if (session.playing) mediaEl.play().catch(() => {});
      else mediaEl.pause();
      return;
    }

    if (session.commandSeq !== lastCommandSeqRef.current) {
      lastCommandSeqRef.current = session.commandSeq;
      if (session.lastCommand === 'seek' && typeof session.seekTarget === 'number') {
        mediaEl.currentTime = session.seekTarget;
      } else if (session.lastCommand === 'restart') {
        mediaEl.currentTime = 0;
        mediaEl.play().catch(() => {});
      } else if (session.lastCommand === 'stop') {
        mediaEl.pause();
        mediaEl.currentTime = 0;
      } else if (session.lastCommand === 'pause') {
        mediaEl.pause();
      } else if (session.lastCommand === 'play') {
        mediaEl.play().catch(() => {});
      }
    } else {
      // Soft clock drift sync for supervisor mirror & secondary screens
      const drift = Math.abs(mediaEl.currentTime - session.currentTime);
      if (
        (!isPublicOutput || outputMuted) &&
        (isPublicOutput || programOutputVisible) &&
        drift > 0.65 &&
        Number.isFinite(session.currentTime)
      ) {
        mediaEl.currentTime = session.currentTime;
      }
      if (session.playing && mediaEl.paused) mediaEl.play().catch(() => {});
      if (!session.playing && !mediaEl.paused) mediaEl.pause();
    }
  }, [
    isPrivatePreview,
    isPublicOutput,
    programOutputVisible,
    outputMuted,
    outputVolume,
    outputLoop,
    masterVolume,
    session?.id,
    session?.playing,
    session?.commandSeq,
    session?.lastCommand,
    session?.seekTarget,
    session?.currentTime,
    videoRef,
  ]);

  // Release hardware video/audio decoder buffers immediately when media URL changes or unmounts
  useEffect(() => {
    const el = videoRef.current;
    return () => {
      releaseMediaElement(el);
    };
  }, [scene?.mediaUrl, scene?.type]);

  const emitProgress = (el: HTMLMediaElement, ended = false) => {
    if (isPrivatePreview) {
      onPreviewTimeUpdate?.({
        currentTime: el.currentTime || 0,
        duration: Number.isFinite(el.duration) ? el.duration : 0,
        playing: !el.paused && !el.ended,
      });
      return;
    }
    if ((isPublicOutput || !programOutputVisible) && session && onSessionProgress) {
      onSessionProgress({
        sessionId: session.id,
        currentTime: el.currentTime || 0,
        duration: Number.isFinite(el.duration) ? el.duration : 0,
        playing: !el.paused && !el.ended,
        ended,
      });
    }
  };

  const renderIdleBackdrop = () => {
    if (!idleBackgroundUrl) return null;
    if (idleBackgroundMediaType === 'video') {
      return (
        <video
          key={`idle-vid-${idleBackgroundUrl}`}
          src={idleBackgroundUrl}
          autoPlay
          loop
          muted
          playsInline
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      );
    }
    return (
      <img
        src={idleBackgroundUrl}
        alt=""
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
      />
    );
  };

  const renderContent = () => {
    if (!scene || scene.type === 'empty' || scene.type === 'black') {
      if (scene?.type !== 'black' && !isPrivatePreview && idleBackgroundUrl) {
        return (
          <div style={{ width: '100%', height: '100%', background: '#000', position: 'relative' }}>
            {renderIdleBackdrop()}
          </div>
        );
      }
      if (!isPublicOutput && (!scene || scene.type === 'empty')) {
        return (
          <div
            style={{
              width: '100%',
              height: '100%',
              background: 'radial-gradient(circle at 50% 45%, #091B36 0%, #030A16 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '8%',
              textAlign: 'center',
              color: 'rgba(182, 204, 230, 0.58)',
              fontSize: 'clamp(11px, 2.2cqw, 16px)',
              fontWeight: 600,
            }}
          >
            {isPrivatePreview
              ? 'Selecciona un himno, versículo o recurso para preparar Vista previa'
              : 'Sin señal en Programa — prepara una escena y presiona Proyectar (F9)'}
          </div>
        );
      }
      return <div style={{ width: '100%', height: '100%', background: '#000000' }} />;
    }

    if (scene.type === 'asset-image' && scene.mediaUrl) {
      return (
        <div style={{ width: '100%', height: '100%', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <img
            src={scene.mediaUrl}
            alt=""
            draggable={false}
            style={{ width: '100%', height: '100%', objectFit: scene.aspectFit || 'contain', display: 'block' }}
          />
        </div>
      );
    }

    if (scene.type === 'asset-video' && scene.mediaUrl) {
      const syncAndStartMedia = (el: HTMLVideoElement) => {
        if (isPrivatePreview) return;
        if (isPublicOutput) {
          el.muted = outputMuted;
          el.volume = Math.max(0, Math.min(1, outputVolume * masterVolume));
        } else {
          el.muted = true;
          el.volume = 0;
        }
        el.loop = outputLoop;
        if (session && session.currentTime > 0.3 && Math.abs(el.currentTime - session.currentTime) > 0.65) {
          try {
            el.currentTime = session.currentTime;
          } catch {
            // ignore seek before ready
          }
        }
        if (session?.playing && el.paused) {
          el.play().catch(() => {});
        }
      };

      return (
        <div style={{ width: '100%', height: '100%', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <video
            key={scene.mediaUrl}
            ref={videoRef}
            src={scene.mediaUrl}
            playsInline
            autoPlay={!isPrivatePreview && Boolean(session?.playing)}
            muted={isPrivatePreview ? previewLocalMuted : !isPublicOutput || outputMuted}
            preload="auto"
            onLoadedMetadata={(e) => {
              syncAndStartMedia(e.currentTarget);
              emitProgress(e.currentTarget);
            }}
            onCanPlay={(e) => {
              syncAndStartMedia(e.currentTarget);
            }}
            onTimeUpdate={(e) => emitProgress(e.currentTarget)}
            onPlay={(e) => emitProgress(e.currentTarget)}
            onPause={(e) => emitProgress(e.currentTarget)}
            onEnded={(e) => emitProgress(e.currentTarget, true)}
            style={{ width: '100%', height: '100%', objectFit: scene.aspectFit || 'contain', display: 'block' }}
          />
        </div>
      );
    }

    if (scene.type === 'asset-audio' && scene.mediaUrl) {
      const syncAndStartAudio = (el: HTMLAudioElement) => {
        if (isPrivatePreview) return;
        if (isPublicOutput) {
          el.muted = outputMuted;
          el.volume = Math.max(0, Math.min(1, outputVolume * masterVolume));
        } else {
          el.muted = true;
          el.volume = 0;
        }
        el.loop = outputLoop;
        if (session && session.currentTime > 0.3 && Math.abs(el.currentTime - session.currentTime) > 0.65) {
          try {
            el.currentTime = session.currentTime;
          } catch {
            // ignore
          }
        }
        if (session?.playing && el.paused) {
          el.play().catch(() => {});
        }
      };

      return (
        <div style={{ width: '100%', height: '100%', background: '#040a14', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', position: 'relative' }}>
          {!isPrivatePreview && idleBackgroundUrl && renderIdleBackdrop()}
          {(isPublicOutput || isPrivatePreview) && (
            <audio
              key={scene.mediaUrl}
              ref={audioRef}
              src={scene.mediaUrl}
              autoPlay={!isPrivatePreview && Boolean(session?.playing)}
              preload="auto"
              onLoadedMetadata={(e) => {
                syncAndStartAudio(e.currentTarget);
                emitProgress(e.currentTarget);
              }}
              onCanPlay={(e) => {
                syncAndStartAudio(e.currentTarget);
              }}
              onTimeUpdate={(e) => emitProgress(e.currentTarget)}
              onEnded={(e) => emitProgress(e.currentTarget, true)}
            />
          )}
          {!isPublicOutput && (
            <div style={{ position: 'relative', zIndex: 2, textAlign: 'center', padding: '4% 6%', borderRadius: 10, background: idleBackgroundUrl ? 'rgba(4,10,20,0.68)' : 'transparent' }}>
              <div style={{ fontSize: '0.8em', color: '#FFC400', fontWeight: 700, letterSpacing: '0.1em' }}>
                AUDIO DE ESCENA
              </div>
              <div style={{ fontSize: '1.05em', color: '#F5F7FA', marginTop: '4px', fontWeight: 600 }}>
                {scene.label}
              </div>
            </div>
          )}
        </div>
      );
    }

    // YouTube Visible Embed (Section 10.1, T20)
    // - Public output runs ControlledYouTubeEmbed with full audio & reports authoritative clock
    // - Private Preview loads live ControlledYouTubeEmbed immediately (muted by default unless 🎧 enabled)
    // - Program supervisor mirror shows LIVE muted ControlledYouTubeEmbed synced with session (zero echo!)
    if (scene.type === 'youtube' && scene.youtube) {
      if (isPublicOutput) {
        const ytSessionCmd: PreviewYouTubeCommand | null = session
          ? {
              seq: session.commandSeq,
              action: session.lastCommand ?? (session.playing ? 'play' : 'pause'),
              value: session.seekTarget,
            }
          : null;
        return (
          <ControlledYouTubeEmbed
            key={`pub-${scene.youtube.videoId}`}
            videoId={scene.youtube.videoId}
            embedUrl={scene.youtube.embedUrl}
            title={scene.youtube.title}
            isPublicOutput={true}
            muted={outputMuted}
            volume={Math.max(0, Math.min(1, outputVolume * masterVolume))}
            loop={outputLoop}
            autoPlay={session ? session.playing : true}
            command={ytSessionCmd}
            initialSeekSeconds={session?.currentTime ?? 0}
            onProgress={(data) => {
              if (session && onSessionProgress) {
                onSessionProgress({
                  sessionId: session.id,
                  currentTime: data.currentTime,
                  duration: data.duration,
                  playing: data.playing,
                  ended: data.ended,
                });
              }
            }}
          />
        );
      }

      if (isPrivatePreview) {
        return (
          <ControlledYouTubeEmbed
            key={`prev-${scene.youtube.videoId}`}
            videoId={scene.youtube.videoId}
            embedUrl={scene.youtube.embedUrl}
            title={scene.youtube.title}
            isPublicOutput={false}
            muted={previewLocalMuted}
            volume={0.75}
            loop={false}
            autoPlay={previewYouTubeActive}
            command={previewYouTubeCommand}
            onProgress={(data) => {
              if (data.playing && !previewYouTubeActive && onActivatePreviewYouTube) {
                onActivatePreviewYouTube();
              }
              onPreviewTimeUpdate?.({
                currentTime: data.currentTime,
                duration: data.duration,
                playing: data.playing,
              });
            }}
          />
        );
      }

      // Program Supervisor Mirror: live video synced to session, ALWAYS muted so audio never echoes!
      const ytMirrorCmd: PreviewYouTubeCommand | null = session
        ? {
            seq: session.commandSeq,
            action: session.lastCommand ?? (session.playing ? 'play' : 'pause'),
            value: session.seekTarget,
          }
        : null;
      return (
        <ControlledYouTubeEmbed
          key={`prog-${scene.youtube.videoId}`}
          videoId={scene.youtube.videoId}
          embedUrl={scene.youtube.embedUrl}
          title={scene.youtube.title}
          isPublicOutput={false}
          disablePointer={true}
          muted={true}
          volume={0}
          loop={outputLoop}
          autoPlay={session ? session.playing : false}
          command={ytMirrorCmd}
          initialSeekSeconds={session?.currentTime ?? 0}
          syncTimeSeconds={programOutputVisible ? session?.currentTime : undefined}
          onProgress={(data) => {
            if (!programOutputVisible && session && onSessionProgress) {
              onSessionProgress({
                sessionId: session.id,
                currentTime: data.currentTime,
                duration: data.duration,
                playing: data.playing,
                ended: data.ended,
              });
            }
          }}
        />
      );
    }

    // Live Window/Screen Capture (CAP-01, CAP-02)
    if (scene.type === 'capture' && scene.capture) {
      return (
        <LiveCaptureVideo
          sourceId={scene.capture.sourceId}
          sourceName={scene.capture.sourceName}
          fallbackThumb={scene.capture.thumbnailDataUrl}
          aspectFit={scene.aspectFit}
        />
      );
    }

    // Bible Slide with full BibleStyleConfig + Clear Text layer separation (T08, T09, BIB-05)!
    if (scene.type === 'bible' && scene.bible) {
      const st = scene.bible.style ?? DEFAULT_BIBLE_STYLE;
      const bgStyle: React.CSSProperties =
        st.backgroundType === 'solid'
          ? { backgroundColor: st.backgroundColor }
          : { background: st.backgroundGradient || st.backgroundColor };

      const textShadowVal = st.textOutline
        ? '-1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000, 0 3px 10px rgba(0,0,0,0.85)'
        : st.textShadow
        ? '0 3px 12px rgba(0,0,0,0.85)'
        : 'none';

      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            alignItems: st.verticalAlign || 'center',
            justifyContent: 'center',
            padding: `${st.safeMarginPct}%`,
            boxSizing: 'border-box',
            ...bgStyle,
          }}
        >
          {st.backgroundType === 'image' && st.backgroundAssetId && (
            <BackgroundMediaLayer
              assetId={st.backgroundAssetId}
              mediaType={st.backgroundMediaType}
              objectFit={st.backgroundImageFit || 'cover'}
              opacity={st.backgroundOpacity ?? 1}
            />
          )}

          {/* Text layer — cleanly hidden when operator triggers "Limpiar texto" while preserving background (T09)! */}
          {!textCleared && (
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                width: '100%',
                padding: '4% 5%',
                borderRadius: '1.2cqw',
                opacity: 1,
                background: `color-mix(in srgb, ${st.plateColor} ${Math.round(st.plateOpacity * 100)}%, transparent)`,
                textAlign: st.textAlign,
                fontFamily: st.fontFamily,
                color: st.textColor,
                textShadow: textShadowVal,
              }}
            >
              {st.showReference && (
                <div
                  style={{
                    fontSize: `${st.referenceSize ?? Math.max(2, st.fontSize * 0.72)}cqw`,
                    fontWeight: 700,
                    color: st.referenceColor ?? '#FFC400',
                    marginBottom: '2.2%',
                    letterSpacing: '0.05em',
                  }}
                >
                  {scene.bible.reference}
                </div>
              )}
              <div
                style={{
                  fontSize: `${scene.bible.text.length > 260 ? st.fontSize * 0.82 : st.fontSize}cqw`,
                  fontWeight: st.fontWeight === 'bold' ? 700 : st.fontWeight === 'semibold' ? 600 : 400,
                  lineHeight: st.lineHeight,
                  wordBreak: 'break-word',
                }}
              >
                {scene.bible.text}
              </div>
              {(st.showVersion || scene.bible.totalSlides > 1) && (
                <div
                  style={{
                    marginTop: '2.4%',
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '1.5cqw',
                    color: '#cbd5e1',
                  }}
                >
                  <span>{st.showVersion ? scene.bible.versionName : ''}</span>
                  {scene.bible.totalSlides > 1 && (
                    <span>
                      {scene.bible.slideIndex + 1} / {scene.bible.totalSlides}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    if (scene.type === 'manual-text' && scene.manualText) {
      const accent =
        scene.manualText.accentColor ??
        MINISTRY_ACCENT[scene.manualText.ministry ?? 'general'] ??
        '#274765';
      const st = scene.manualText.style;
      const bgStyle: React.CSSProperties = st
        ? st.backgroundType === 'solid'
          ? { backgroundColor: st.backgroundColor }
          : { background: st.backgroundGradient || st.backgroundColor }
        : { background: 'radial-gradient(circle at 50% 25%, #122d54 0%, #071B35 85%)' };

      const textShadowVal = st?.textOutline
        ? '-1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000, 0 3px 10px rgba(0,0,0,0.85)'
        : st?.textShadow
        ? '0 3px 12px rgba(0,0,0,0.85)'
        : 'none';

      const plateBg = st
        ? `color-mix(in srgb, ${st.plateColor} ${Math.round(st.plateOpacity * 100)}%, transparent)`
        : 'transparent';

      const bodySize = st
        ? scene.manualText.body.length > 340
          ? st.fontSize * 0.78
          : st.fontSize
        : scene.manualText.body.length > 340
        ? 2.2
        : 2.75;

      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            ...bgStyle,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: st?.verticalAlign || 'center',
            alignItems: 'center',
            padding: st ? `${st.safeMarginPct}%` : '6% 8%',
            boxSizing: 'border-box',
            color: st?.textColor ?? '#F5F7FA',
            textAlign: st?.textAlign ?? 'center',
            fontFamily: st?.fontFamily ?? 'inherit',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {st?.backgroundType === 'image' && st.backgroundAssetId && (
            <BackgroundMediaLayer
              assetId={st.backgroundAssetId}
              mediaType={st.backgroundMediaType}
              objectFit={st.backgroundImageFit || 'cover'}
              opacity={st.backgroundOpacity ?? 1}
            />
          )}

          {!textCleared && (
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                width: '100%',
                padding: st ? '3.5% 5%' : '0',
                borderRadius: '1.2cqw',
                background: plateBg,
                display: 'flex',
                flexDirection: 'column',
                alignItems:
                  st?.textAlign === 'left'
                    ? 'flex-start'
                    : st?.textAlign === 'right'
                    ? 'flex-end'
                    : 'center',
                textShadow: textShadowVal,
              }}
            >
              <div style={{ width: '14%', height: '0.5cqw', minHeight: 3, background: accent, borderRadius: '999px', marginBottom: '2%' }} />
              {scene.manualText.subtitle && (
                <div style={{ fontSize: '2.0cqw', textTransform: 'uppercase', letterSpacing: '0.14em', color: st?.referenceColor ?? '#FFC400', marginBottom: '1%', fontWeight: 700 }}>
                  {scene.manualText.subtitle}
                </div>
              )}
              <div style={{ fontSize: `${st ? Math.max(2.6, st.fontSize * 1.15) : 4}cqw`, fontWeight: 700, color: st?.referenceColor ?? '#fff', marginBottom: '2.4%', lineHeight: 1.15 }}>
                {scene.manualText.title}
              </div>
              <div
                style={{
                  fontSize: `${bodySize}cqw`,
                  lineHeight: st?.lineHeight ?? 1.48,
                  color: st?.textColor ?? '#e2e8f0',
                  whiteSpace: 'pre-line',
                  maxWidth: '94%',
                  fontWeight: st?.fontWeight === 'bold' ? 700 : st?.fontWeight === 'semibold' ? 600 : 500,
                }}
              >
                {scene.manualText.body}
              </div>
              {scene.manualText.footer && (
                <div style={{ marginTop: '2.2%', fontSize: '1.35cqw', color: '#cbd5e1' }}>
                  {scene.manualText.footer}
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    if (scene.type === 'candidate' && scene.candidate) {
      const c = scene.candidate;
      const accent = MINISTRY_ACCENT[c.ministry] ?? '#1d4ed8';
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            background: 'linear-gradient(145deg, #071B35 0%, #102943 60%, #061326 100%)',
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '6.5% 7.5%',
            boxSizing: 'border-box',
            gap: '5%',
            position: 'relative',
            color: '#F5F7FA',
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '1.2%', background: accent }} />
          {c.photoUrl && (
            <div style={{ width: '34%', height: '76%', borderRadius: '1.4cqw', overflow: 'hidden', background: '#040a14', border: '2px solid rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <img src={c.photoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
          )}
          {!textCleared && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: c.photoUrl ? 'flex-start' : 'center', textAlign: c.photoUrl ? 'left' : 'center' }}>
              <div style={{ fontSize: '1.75cqw', letterSpacing: '0.16em', color: '#FFC400', fontWeight: 700, textTransform: 'uppercase', marginBottom: '1.5%' }}>
                {c.eventTitle || 'CEREMONIA DE INVESTIDURA'}
              </div>
              <div style={{ fontSize: c.fullName.length > 28 ? '4.1cqw' : '5.3cqw', fontWeight: 700, color: '#fff', lineHeight: 1.12, marginBottom: '2.4%' }}>
                {c.fullName}
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '1cqw', padding: '0.8cqw 1.8cqw', borderRadius: '0.7cqw', background: accent, color: '#fff', fontSize: '2.4cqw', fontWeight: 600, marginBottom: '2%' }}>
                <span>{c.ministryLabel}</span>
                {c.className && <span>· {c.className}</span>}
                {c.advanced && <span>+ Avanzado</span>}
              </div>
              {c.recognition && <div style={{ fontSize: '2.2cqw', color: '#fde68a', marginBottom: '1%' }}>{c.recognition}</div>}
              {(c.clubName || c.church || c.eventTheme) && (
                <div style={{ fontSize: '1.85cqw', color: '#cbd5e1' }}>
                  {[c.clubName, c.church, c.eventTheme].filter(Boolean).join(' · ')}
                </div>
              )}
            </div>
          )}
          {c.logoUrl && (
            <img src={c.logoUrl} alt="" style={{ position: 'absolute', top: '5%', right: '5%', width: '10%', height: '16%', objectFit: 'contain' }} />
          )}
        </div>
      );
    }

    if (scene.type === 'certification' && scene.certification) {
      const cert = scene.certification;
      return (
        <div style={{ width: '100%', height: '100%', background: 'linear-gradient(155deg, #071B35 0%, #102943 100%)', padding: '6% 8%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', color: '#F5F7FA' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '1.8cqw', color: '#FFC400', letterSpacing: '0.16em', fontWeight: 700 }}>
              CERTIFICACIÓN DE INVESTIDURA · {cert.year}
            </div>
            <div style={{ fontSize: '4.1cqw', fontWeight: 700, marginTop: '0.6%' }}>{cert.church}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, Math.min(4, cert.countsByMinistry.length))}, 1fr)`, gap: '2cqw' }}>
            {cert.countsByMinistry.map((m) => (
              <div key={m.ministry} style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: '1cqw', padding: '2cqw' }}>
                <div style={{ fontSize: '1.9cqw', fontWeight: 700, color: '#93c5fd' }}>{m.label}</div>
                <div style={{ fontSize: '4.2cqw', fontWeight: 800, color: '#fff', margin: '0.6cqw 0' }}>{m.total}</div>
                <div style={{ fontSize: '1.45cqw', color: '#cbd5e1' }}>
                  {m.byClass.map((bc) => `${bc.className}: ${bc.count}`).join(' · ')}
                </div>
              </div>
            ))}
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2.5cqw', fontWeight: 700, color: '#FFC400' }}>
              Total de aspirantes registrados: {cert.grandTotal}
            </div>
            <div style={{ fontSize: '1.3cqw', color: '#94a3b8', marginTop: '0.6%' }}>{cert.disclaimer}</div>
          </div>
        </div>
      );
    }

    if (scene.type === 'song-section' && scene.songSection) {
      return (
        <div style={{ width: '100%', height: '100%', background: 'linear-gradient(160deg, #071B35 0%, #0d2544 100%)', padding: '6.5% 8%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', color: '#fff', position: 'relative' }}>
          {!textCleared && (
            <>
              <div style={{ position: 'absolute', top: '5%', fontSize: '2cqw', color: '#FFC400', fontWeight: 700 }}>
                {scene.songSection.songNumber ? `#${scene.songSection.songNumber} · ` : ''}
                {scene.songSection.songTitle} — {scene.songSection.sectionLabel}
              </div>
              <div style={{ fontSize: '4.3cqw', lineHeight: 1.42, fontWeight: 600, whiteSpace: 'pre-line', maxWidth: '92%' }}>
                {scene.songSection.lines}
              </div>
            </>
          )}
        </div>
      );
    }

    if (scene.type === 'pdf-page' && scene.pdfPage) {
      return (
        <div style={{ width: '100%', height: '100%', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Suspense fallback={null}>
            <LazyPdfPageCanvas
              pdfUrl={scene.pdfPage.pdfUrl}
              pageNumber={scene.pdfPage.pageNumber}
              scale={isPublicOutput ? 2.4 : 1.0}
              silentOnError={isPublicOutput}
            />
          </Suspense>
        </div>
      );
    }

    if (scene.type === 'slide' && scene.slide) {
      const sl = scene.slide;
      return (
        <div style={{ width: '100%', height: '100%', backgroundColor: sl.backgroundColor || '#071B35', position: 'relative', overflow: 'hidden' }}>
          {sl.backgroundAssetId && (
            <BackgroundMediaLayer
              assetId={sl.backgroundAssetId}
              mediaType={sl.backgroundMediaType}
              objectFit="cover"
              opacity={1}
            />
          )}
          {sl.backgroundAssetId && (sl.backgroundOverlayOpacity ?? 0.4) > 0 && (
            <div style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${sl.backgroundOverlayOpacity ?? 0.4})` }} />
          )}
          {[...sl.elements]
            .sort((a, b) => a.zIndex - b.zIndex)
            .filter((el) => !(textCleared && el.type === 'text'))
            .map((el) => (
              <div
                key={el.id}
                style={{
                  position: 'absolute',
                  left: `${el.x}%`,
                  top: `${el.y}%`,
                  width: `${el.width}%`,
                  height: `${el.height}%`,
                  zIndex: el.zIndex,
                  opacity: el.opacity ?? 1,
                  backgroundColor: el.backgroundColor,
                  borderRadius: el.borderRadius ? `${el.borderRadius}px` : undefined,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent:
                    el.textAlign === 'left' ? 'flex-start' : el.textAlign === 'right' ? 'flex-end' : 'center',
                  overflow: 'hidden',
                }}
              >
                {el.type === 'text' && (
                  <div
                    style={{
                      width: '100%',
                      fontSize: `${(el.fontSize ?? 4) * 0.5625}cqw`,
                      fontWeight: el.fontWeight === 'bold' ? 700 : el.fontWeight === 'semibold' ? 600 : 400,
                      fontStyle: el.fontStyle ?? 'normal',
                      color: el.color ?? '#F5F7FA',
                      textAlign: el.textAlign ?? 'center',
                      lineHeight: el.lineHeight ?? 1.25,
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {el.text}
                  </div>
                )}
                {el.type === 'image' && el.assetId && (
                  <img
                    src={`ja-media://asset/${encodeURIComponent(el.assetId)}`}
                    alt=""
                    style={{ width: '100%', height: '100%', objectFit: el.objectFit ?? 'contain', display: 'block' }}
                  />
                )}
              </div>
            ))}
        </div>
      );
    }

    return <div style={{ width: '100%', height: '100%', background: '#000' }} />;
  };

  return <div style={{ width: '100%', height: '100%', position: 'relative' }}>{renderContent()}</div>;
};

/**
 * Broadcast-grade A/B Crossfade SceneRenderer:
 * When `transitionMs > 0` (Fundido) and the active scene changes on Program / Public Output,
 * keeps the outgoing scene frozen & silent beneath while smoothly fading in the new scene
 * over `transitionMs` ms (0 ms = instant hard cut). Also smoothly fades Logo JA & Black shutter.
 */
export const SceneRenderer: React.FC<SceneRendererProps> = (props) => {
  const {
    scene,
    isBlack = false,
    isFrozen = false,
    frozenSnapshotUrl = null,
    frozenScene = null,
    frozenTextCleared = false,
    frozenShowLogoOverlay = false,
    frozenIsBlack = false,
    showLogoOverlay = false,
    logoUrl = null,
    logoFallbackUrl = null,
    logoMediaType = 'image',
    idleBackgroundUrl = null,
    idleBackgroundMediaType = 'image',
    identifyLabel = null,
    isPublicOutput = false,
    isPrivatePreview = false,
    transitionMs = 450,
    showSafeZones = false,
  } = props;

  // Keep the captured frozen frame mounted briefly during unfreeze so it crossfades smoothly
  // out to reveal the live/playing scene underneath!
  const [freezeLayer, setFreezeLayer] = useState<{
    snapshotUrl: string | null;
    scene: ScenePayload | null;
    textCleared: boolean;
    showLogoOverlay: boolean;
    isBlack: boolean;
    visible: boolean;
  } | null>(null);

  const freezeFadeTimerRef = useRef<number | null>(null);
  const frozenPropsRef = useRef({
    frozenSnapshotUrl,
    frozenScene,
    frozenTextCleared,
    frozenShowLogoOverlay,
    frozenIsBlack,
  });
  frozenPropsRef.current = {
    frozenSnapshotUrl,
    frozenScene,
    frozenTextCleared,
    frozenShowLogoOverlay,
    frozenIsBlack,
  };

  useEffect(() => {
    if (freezeFadeTimerRef.current !== null) {
      window.clearTimeout(freezeFadeTimerRef.current);
      freezeFadeTimerRef.current = null;
    }
    if (!isPublicOutput) {
      setFreezeLayer(null);
      return;
    }
    if (isFrozen) {
      const f = frozenPropsRef.current;
      setFreezeLayer({
        snapshotUrl: f.frozenSnapshotUrl ?? null,
        scene: f.frozenScene ?? null,
        textCleared: Boolean(f.frozenTextCleared),
        showLogoOverlay: Boolean(f.frozenShowLogoOverlay),
        isBlack: Boolean(f.frozenIsBlack),
        visible: true,
      });
      return;
    }
    // Unfreezing: smoothly fade out the frozen curtain over transitionMs
    setFreezeLayer((prev) => (prev ? { ...prev, visible: false } : null));
    if (transitionMs <= 0) {
      setFreezeLayer(null);
      return;
    }
    freezeFadeTimerRef.current = window.setTimeout(() => {
      freezeFadeTimerRef.current = null;
      setFreezeLayer(null);
    }, transitionMs + 90);
    return () => {
      if (freezeFadeTimerRef.current !== null) {
        window.clearTimeout(freezeFadeTimerRef.current);
        freezeFadeTimerRef.current = null;
      }
    };
  }, [isPublicOutput, isFrozen, frozenSnapshotUrl, transitionMs]);

  const effectiveIdleUrl = isPrivatePreview ? null : idleBackgroundUrl;
  const sceneKey = getSceneTransitionKey(scene, effectiveIdleUrl);

  // Always keep the latest render snapshot in a ref WITHOUT putting object references
  // (`scene`) into the crossfade effect deps — IPC clones `scene` on every video timecode tick,
  // which previously cancelled the rAF & timer mid-fade and left the incoming scene stuck at opacity 0!
  const latestRenderRef = useRef({
    scene,
    textCleared: props.textCleared,
    idleBackgroundUrl: effectiveIdleUrl,
    idleBackgroundMediaType,
  });
  latestRenderRef.current = {
    scene,
    textCleared: props.textCleared,
    idleBackgroundUrl: effectiveIdleUrl,
    idleBackgroundMediaType,
  };

  const prevSceneRef = useRef<{
    key: string;
    scene: ScenePayload | null;
    textCleared?: boolean;
    idleBackgroundUrl?: string | null;
    idleBackgroundMediaType?: 'image' | 'video' | null;
  }>({
    key: sceneKey,
    scene,
    textCleared: props.textCleared,
    idleBackgroundUrl: effectiveIdleUrl,
    idleBackgroundMediaType,
  });

  // Keep prevSceneRef's payload fresh while staying on the SAME sceneKey
  if (prevSceneRef.current.key === sceneKey) {
    prevSceneRef.current = {
      key: sceneKey,
      scene,
      textCleared: props.textCleared,
      idleBackgroundUrl: effectiveIdleUrl,
      idleBackgroundMediaType,
    };
  }

  const [outgoing, setOutgoing] = useState<{
    key: string;
    scene: ScenePayload | null;
    textCleared?: boolean;
    idleBackgroundUrl?: string | null;
    idleBackgroundMediaType?: 'image' | 'video' | null;
  } | null>(null);
  const [fadingKey, setFadingKey] = useState<string | null>(null);
  const [fadeActive, setFadeActive] = useState(true);

  const canCrossfade = !isPrivatePreview && transitionMs > 0;
  const isNewSceneThisRender =
    canCrossfade && prevSceneRef.current.key !== sceneKey;

  useEffect(() => {
    const prev = prevSceneRef.current;
    const latest = latestRenderRef.current;
    if (prev.key === sceneKey) {
      return;
    }

    if (!canCrossfade) {
      prevSceneRef.current = {
        key: sceneKey,
        scene: latest.scene,
        textCleared: latest.textCleared,
        idleBackgroundUrl: latest.idleBackgroundUrl,
        idleBackgroundMediaType: latest.idleBackgroundMediaType,
      };
      setOutgoing(null);
      setFadingKey(null);
      setFadeActive(true);
      return;
    }

    // Snapshot previous scene into silent outgoing layer & fade in the new scene smoothly
    setOutgoing(prev);
    setFadingKey(sceneKey);
    setFadeActive(false);
    prevSceneRef.current = {
      key: sceneKey,
      scene: latest.scene,
      textCleared: latest.textCleared,
      idleBackgroundUrl: latest.idleBackgroundUrl,
      idleBackgroundMediaType: latest.idleBackgroundMediaType,
    };

    let activated = false;
    const activateFade = () => {
      if (activated) return;
      activated = true;
      setFadeActive(true);
    };

    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(activateFade);
    });
    // Fallback timer guarantees opacity reaches 1 even if Chromium throttles rAF on a background/covered window!
    const fallbackReveal = window.setTimeout(activateFade, 36);

    const timer = window.setTimeout(() => {
      activateFade();
      setOutgoing(null);
      setFadingKey(null);
    }, transitionMs + 90);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(fallbackReveal);
      window.clearTimeout(timer);
    };
  }, [sceneKey, canCrossfade, transitionMs]);

  const incomingOpacity =
    isNewSceneThisRender || (fadingKey === sceneKey && !fadeActive) ? 0 : 1;
  const incomingTransition =
    !isNewSceneThisRender && fadingKey === sceneKey && fadeActive && transitionMs > 0
      ? `opacity ${transitionMs}ms ease-in-out`
      : 'none';

  return (
    <div style={{ width: '100%', height: '100%', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative' }}>
      <div style={{ position: 'relative', width: '100%', maxHeight: '100%', aspectRatio: '16 / 9', containerType: 'inline-size', overflow: 'hidden', background: '#000' }}>
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            opacity: isBlack ? 0 : 1,
            transition: transitionMs > 0 ? `opacity ${transitionMs}ms ease` : 'none',
          }}
        >
          {/* Outgoing silent scene layer during A/B crossfade */}
          {outgoing && canCrossfade && (
            <div
              key={`out-${outgoing.key}`}
              data-testid="scene-outgoing-layer"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 1,
                pointerEvents: 'none',
              }}
            >
              <SceneLayer
                scene={outgoing.scene}
                textCleared={outgoing.textCleared}
                idleBackgroundUrl={outgoing.idleBackgroundUrl}
                idleBackgroundMediaType={outgoing.idleBackgroundMediaType ?? idleBackgroundMediaType}
                isPublicOutput={false}
                isPrivatePreview={false}
                outputMuted={true}
                outputVolume={0}
                session={null}
              />
            </div>
          )}

          {/* Active / incoming scene layer — stable key per sceneKey so switching Cortar/Fundido NEVER reloads active video/YouTube */}
          <div
            key={`in-${sceneKey}`}
            data-testid="scene-active-layer"
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 2,
              opacity: incomingOpacity,
              transition: incomingTransition,
            }}
          >
            <SceneLayer {...props} />
          </div>
        </div>

        {/* Independent Authorized Logo Overlay Layer (static image OR animated video loop!) */}
        {logoUrl && (
          logoMediaType === 'video' ? (
            <video
              key={`logo-vid-${logoUrl}`}
              src={logoUrl}
              autoPlay
              loop
              muted
              playsInline
              style={{
                position: 'absolute',
                top: '4.5%',
                right: '4.5%',
                width: '13%',
                height: '18%',
                objectFit: 'contain',
                pointerEvents: 'none',
                zIndex: 50,
                opacity: showLogoOverlay && !isBlack ? 1 : 0,
                transition: transitionMs > 0 ? `opacity ${transitionMs}ms ease` : 'none',
              }}
            />
          ) : (
            <img
              src={logoUrl}
              alt=""
              onError={(e) => {
                if (logoFallbackUrl && e.currentTarget.src !== logoFallbackUrl) {
                  e.currentTarget.src = logoFallbackUrl;
                }
              }}
              style={{
                position: 'absolute',
                top: '4.5%',
                right: '4.5%',
                width: '11%',
                height: '16%',
                objectFit: 'contain',
                pointerEvents: 'none',
                zIndex: 50,
                opacity: showLogoOverlay && !isBlack ? 1 : 0,
                transition: transitionMs > 0 ? `opacity ${transitionMs}ms ease` : 'none',
              }}
            />
          )
        )}

        {/* Frozen Public Curtain (zIndex 55: hides live changes underneath while keeping audio alive, below Black F10) */}
        {isPublicOutput && freezeLayer && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 55,
              background: '#000',
              pointerEvents: 'none',
              opacity: freezeLayer.visible && !isBlack ? 1 : 0,
              transition: transitionMs > 0 ? `opacity ${transitionMs}ms ease-in-out` : 'none',
            }}
          >
            {freezeLayer.snapshotUrl ? (
              <img
                src={freezeLayer.snapshotUrl}
                alt=""
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
            ) : freezeLayer.isBlack ? (
              <div style={{ width: '100%', height: '100%', background: '#000' }} />
            ) : (
              <SceneLayer
                scene={freezeLayer.scene}
                textCleared={freezeLayer.textCleared}
                idleBackgroundUrl={idleBackgroundUrl}
                idleBackgroundMediaType={idleBackgroundMediaType}
                isPublicOutput={false}
                isPrivatePreview={false}
                outputMuted={true}
                outputVolume={0}
                session={null}
              />
            )}
          </div>
        )}

        {/* Reversible Black Shutter */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: '#000000',
            pointerEvents: 'none',
            opacity: isBlack ? 1 : 0,
            transition: transitionMs > 0 ? `opacity ${transitionMs}ms ease` : 'none',
            zIndex: 60,
          }}
        />

        {/* Temporary Display Identification Overlay (Section 4) */}
        {identifyLabel && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(7,27,53,0.85)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 90,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                padding: '3cqw 6cqw',
                borderRadius: '1.5cqw',
                border: '3px solid #FFC400',
                background: '#102943',
                color: '#F5F7FA',
                fontSize: '5cqw',
                fontWeight: 800,
                textAlign: 'center',
              }}
            >
              {identifyLabel}
            </div>
          </div>
        )}

        {showSafeZones && !isPublicOutput && (
          <div style={{ position: 'absolute', inset: '5%', border: '1px dashed rgba(255,196,0,0.6)', pointerEvents: 'none', zIndex: 99 }} />
        )}
      </div>
    </div>
  );
};
