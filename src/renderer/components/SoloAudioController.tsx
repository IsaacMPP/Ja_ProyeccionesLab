// =============================================================================
// JA PROYECCIONES LAB — Single Global Solo Audio / BGM Controller
// Plays local MP3/WAV/MP4 audio tracks AND official YouTube embeds in Solo Audio
// mode (with play/pause/stop/seek/loop/volume/ducking) without altering visual outputs!
// =============================================================================

import React, { useEffect, useMemo, useRef } from 'react';
import type { LiveState } from '../../shared/types';
import {
  ControlledYouTubeEmbed,
  type PreviewYouTubeCommand,
} from '../../projection/SceneRenderer';

interface Props {
  liveState: LiveState;
  audioOutputDeviceId: string;
  bgmFadeMs?: number;
  fadeOutSeq?: number;
}

function extractYouTubeEmbedInfo(mediaUrl: string | null): { videoId: string; embedUrl: string } | null {
  if (!mediaUrl) return null;
  if (mediaUrl.startsWith('youtube:') || mediaUrl.startsWith('ja-youtube://')) {
    const id = mediaUrl.replace(/^(?:youtube:|ja-youtube:\/\/)/, '').trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(id)) {
      return {
        videoId: id,
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`,
      };
    }
  }
  const embedMatch = mediaUrl.match(
    /^https?:\/\/(?:www\.)?(?:youtube-nocookie\.com|youtube\.com)\/embed\/([A-Za-z0-9_-]{11})/i
  );
  if (embedMatch) {
    const id = embedMatch[1];
    return {
      videoId: id,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`,
    };
  }
  const watchMatch = mediaUrl.match(
    /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/watch\?.*v=|youtu\.be\/)([A-Za-z0-9_-]{11})/i
  );
  if (watchMatch) {
    const id = watchMatch[1];
    return {
      videoId: id,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`,
    };
  }
  return null;
}

export const SoloAudioController: React.FC<Props> = ({
  liveState,
  audioOutputDeviceId,
  bgmFadeMs = 600,
  fadeOutSeq = 0,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastSeqRef = useRef<number>(0);
  const lastUrlRef = useRef<string | null>(null);
  const lastYtReportRef = useRef<number>(0);
  const lastFadeSeqRef = useRef<number>(fadeOutSeq);
  const [fadeMultiplier, setFadeMultiplier] = React.useState<number>(1);
  const channel = liveState.soloAudioChannel;

  const ytInfo = useMemo(() => extractYouTubeEmbedInfo(channel.mediaUrl), [channel.mediaUrl]);
  const isYouTube = Boolean(ytInfo);

  const duckFactor = liveState.bgmDuckingActive
    ? liveState.bgmDuckPolicy === 'pause'
      ? 0
      : liveState.bgmDuckPolicy === 'duck'
      ? 0.25
      : 1
    : 1;
  const effectiveVolume = Math.max(
    0,
    Math.min(1, channel.volume * liveState.masterVolume * duckFactor * fadeMultiplier)
  );
  const effectiveMuted = channel.muted || (liveState.bgmDuckingActive && liveState.bgmDuckPolicy === 'pause');

  // Smooth audio Fade-Out ramp respecting settings.bgmFadeMs (works for both local HTML5 & YouTube Solo Audio!)
  useEffect(() => {
    if (fadeOutSeq === lastFadeSeqRef.current) return;
    lastFadeSeqRef.current = fadeOutSeq;
    if (!channel.playing) {
      setFadeMultiplier(1);
      return;
    }
    const duration = Math.max(250, Math.min(4000, bgmFadeMs || 600));
    const startedAt = performance.now();
    let rafId = 0;
    let cancelled = false;

    const tick = (now: number) => {
      if (cancelled) return;
      const t = Math.min(1, (now - startedAt) / duration);
      // Smooth ease-out curve for natural church audio fade
      const mult = Math.max(0, (1 - t) * (1 - t));
      setFadeMultiplier(mult);
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        void window.jaProyecciones.controlSoloAudio({ action: 'pause' });
        window.setTimeout(() => {
          if (!cancelled) setFadeMultiplier(1);
        }, 120);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      setFadeMultiplier(1);
    };
  }, [fadeOutSeq, bgmFadeMs, channel.playing]);

  // Apply output audio device (setSinkId) when supported
  useEffect(() => {
    const el = audioRef.current as (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (!el || typeof el.setSinkId !== 'function') return;
    const sink = audioOutputDeviceId && audioOutputDeviceId !== 'default' ? audioOutputDeviceId : '';
    el.setSinkId(sink).catch(() => {
      // Fallback safely to OS default audio device
    });
  }, [audioOutputDeviceId]);

  // Apply volume, ducking, mute, loop for local HTML5 media
  useEffect(() => {
    const el = audioRef.current;
    if (!el || isYouTube) return;
    el.volume = effectiveVolume;
    el.muted = channel.muted;
    el.loop = channel.loop;
    if (liveState.bgmDuckingActive && liveState.bgmDuckPolicy === 'pause' && !el.paused) {
      el.pause();
    } else if (!liveState.bgmDuckingActive && channel.playing && el.paused && el.src) {
      el.play().catch(() => {});
    }
  }, [
    isYouTube,
    effectiveVolume,
    channel.muted,
    channel.loop,
    channel.playing,
    liveState.bgmDuckingActive,
    liveState.bgmDuckPolicy,
  ]);

  // React to source URL & transport commands for local HTML5 media
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    if (!channel.mediaUrl || isYouTube) {
      if (lastUrlRef.current !== null) {
        el.pause();
        el.removeAttribute('src');
        el.load();
        lastUrlRef.current = null;
      }
      return;
    }

    if (lastUrlRef.current !== channel.mediaUrl) {
      lastUrlRef.current = channel.mediaUrl;
      el.src = channel.mediaUrl;
      el.load();
      if (channel.playing) {
        el.play().catch(() => {});
      }
    }

    if (channel.commandSeq !== lastSeqRef.current) {
      lastSeqRef.current = channel.commandSeq;
      if (channel.lastCommand === 'play') {
        el.play().catch(() => {});
      } else if (channel.lastCommand === 'pause') {
        el.pause();
      } else if (channel.lastCommand === 'stop') {
        el.pause();
        el.currentTime = 0;
      } else if (channel.lastCommand === 'restart') {
        el.currentTime = 0;
        el.play().catch(() => {});
      } else if (channel.lastCommand === 'seek' && typeof channel.seekTarget === 'number') {
        el.currentTime = Math.max(0, channel.seekTarget);
      }
    }
  }, [isYouTube, channel.mediaUrl, channel.playing, channel.commandSeq, channel.lastCommand, channel.seekTarget]);

  // Report local HTML5 playback time back to main state
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    let lastReport = 0;
    const report = (force = false) => {
      const now = Date.now();
      if (!force && now - lastReport < 350) return;
      lastReport = now;
      window.jaProyecciones.reportSoloAudioProgress({
        currentTime: Number.isFinite(el.currentTime) ? el.currentTime : 0,
        duration: Number.isFinite(el.duration) ? el.duration : 0,
        playing: !el.paused && !el.ended,
      });
    };
    const onTime = () => report(false);
    const onState = () => report(true);
    const onEnded = () => {
      report(true);
      if (!el.loop) {
        void window.jaProyecciones.controlSoloAudio({ action: 'pause' });
      }
    };
    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onState);
    el.addEventListener('play', onState);
    el.addEventListener('pause', onState);
    el.addEventListener('ended', onEnded);
    return () => {
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onState);
      el.removeEventListener('play', onState);
      el.removeEventListener('pause', onState);
      el.removeEventListener('ended', onEnded);
    };
  }, []);

  const ytCommand: PreviewYouTubeCommand | null = isYouTube
    ? {
        seq: channel.commandSeq,
        action: channel.lastCommand ?? (channel.playing ? 'play' : 'pause'),
        value: channel.seekTarget,
      }
    : null;

  return (
    <>
      <video ref={audioRef as React.RefObject<HTMLVideoElement>} style={{ display: 'none' }} playsInline />
      {ytInfo && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: -9999,
            bottom: 0,
            width: 240,
            height: 135,
            opacity: 0.01,
            pointerEvents: 'none',
            overflow: 'hidden',
          }}
        >
          <ControlledYouTubeEmbed
            key={`solo-yt-${ytInfo.videoId}`}
            videoId={ytInfo.videoId}
            embedUrl={ytInfo.embedUrl}
            title={channel.title || 'YouTube Solo Audio'}
            isPublicOutput={true}
            muted={effectiveMuted}
            volume={effectiveVolume}
            loop={channel.loop}
            autoPlay={channel.playing}
            command={ytCommand}
            onProgress={(data) => {
              const now = Date.now();
              if (!data.ended && now - lastYtReportRef.current < 300) return;
              lastYtReportRef.current = now;
              window.jaProyecciones.reportSoloAudioProgress({
                currentTime: data.currentTime,
                duration: data.duration,
                playing: data.playing,
              });
              if (data.ended && !channel.loop) {
                void window.jaProyecciones.controlSoloAudio({ action: 'pause' });
              }
            }}
          />
        </div>
      )}
    </>
  );
};
