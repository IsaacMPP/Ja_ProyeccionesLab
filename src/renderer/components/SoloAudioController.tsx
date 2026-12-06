// =============================================================================
// JA PROYECCIONES LAB — Single Global Solo Audio / BGM HTML5 Controller
// Plays local MP3/WAV or audio track of local MP4/hymns without altering visual
// =============================================================================

import React, { useEffect, useRef } from 'react';
import type { LiveState } from '../../shared/types';

interface Props {
  liveState: LiveState;
  audioOutputDeviceId: string;
}

export const SoloAudioController: React.FC<Props> = ({ liveState, audioOutputDeviceId }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastSeqRef = useRef<number>(0);
  const lastUrlRef = useRef<string | null>(null);
  const channel = liveState.soloAudioChannel;

  // Apply output audio device (setSinkId) when supported
  useEffect(() => {
    const el = audioRef.current as (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (!el || typeof el.setSinkId !== 'function') return;
    const sink = audioOutputDeviceId && audioOutputDeviceId !== 'default' ? audioOutputDeviceId : '';
    el.setSinkId(sink).catch(() => {
      // Fallback safely to OS default audio device
    });
  }, [audioOutputDeviceId]);

  // Apply volume, ducking, mute, loop
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const duckFactor = liveState.bgmDuckingActive
      ? liveState.bgmDuckPolicy === 'pause'
        ? 0
        : liveState.bgmDuckPolicy === 'duck'
        ? 0.25
        : 1
      : 1;
    el.volume = Math.max(0, Math.min(1, channel.volume * liveState.masterVolume * duckFactor));
    el.muted = channel.muted;
    el.loop = channel.loop;
    if (liveState.bgmDuckingActive && liveState.bgmDuckPolicy === 'pause' && !el.paused) {
      el.pause();
    } else if (!liveState.bgmDuckingActive && channel.playing && el.paused && el.src) {
      el.play().catch(() => {});
    }
  }, [
    channel.volume,
    channel.muted,
    channel.loop,
    channel.playing,
    liveState.masterVolume,
    liveState.bgmDuckingActive,
    liveState.bgmDuckPolicy,
  ]);

  // React to source URL & transport commands
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    if (!channel.mediaUrl) {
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
  }, [channel.mediaUrl, channel.playing, channel.commandSeq, channel.lastCommand, channel.seekTarget]);

  // Report playback time back to main state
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

  // Hidden <video> element works cleanly for both MP3/WAV and MP4 audio-track playback in Chromium!
  return <video ref={audioRef as React.RefObject<HTMLVideoElement>} style={{ display: 'none' }} playsInline />;
};
