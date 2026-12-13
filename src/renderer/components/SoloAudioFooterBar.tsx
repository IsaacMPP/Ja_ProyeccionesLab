// =============================================================================
// JA PROYECCIONES LAB — Persistent Single Global Solo Audio Footer Bar
// =============================================================================

import React, { useState } from 'react';
import type { LiveState } from '../../shared/types';
import { formatDurationSeconds } from '../../shared/utils';

interface Props {
  liveState: LiveState;
  bgmFadeMs?: number;
  onFadeOutSoloAudio: () => void;
  onStopAllAudio: () => void;
}

export const SoloAudioFooterBar: React.FC<Props> = ({
  liveState,
  bgmFadeMs = 400,
  onFadeOutSoloAudio,
  onStopAllAudio,
}) => {
  const ch = liveState.soloAudioChannel;
  const hasTrack = Boolean(ch.mediaUrl);
  const [manualExpanded, setManualExpanded] = useState(false);

  // Auto-collapse into a slim 24px bar when idle to give 720p/laptop screens maximum vertical workspace!
  const isCollapsed = !hasTrack && !ch.playing && !manualExpanded;

  if (isCollapsed) {
    return (
      <footer className="solo-audio-bar is-collapsed" aria-label="Canal global Solo audio">
        <button
          className="solo-audio-idle-btn"
          onClick={() => setManualExpanded(true)}
          title="Expandir controles de Solo audio"
        >
          <span>♫ Solo audio en espera</span>
          <span style={{ opacity: 0.7 }}>· Expandir ▴</span>
        </button>
        <button
          className="btn btn-xs btn-ghost"
          style={{ padding: '1px 7px', fontSize: 10.5, color: '#FCA5A5' }}
          onClick={onStopAllAudio}
          title="Detener todo el audio (Ctrl+Shift+M)"
        >
          🔇 Silenciar todo
        </button>
      </footer>
    );
  }

  return (
    <footer className="solo-audio-bar" aria-label="Canal global Solo audio">
      <div className="solo-audio-left">
        <span className={`badge ${ch.playing ? 'badge-live' : ''}`}>
          {ch.playing ? '● Solo audio' : 'Solo audio'}
        </span>
        <div style={{ minWidth: 0 }}>
          <div className="solo-audio-track" title={ch.title ?? 'Sin pista en Solo audio'}>
            {ch.title ?? 'Sin pista cargada (no cambia visual)'}
          </div>
          {liveState.bgmDuckingActive && (
            <div style={{ fontSize: 10, color: '#FCD34D' }}>
              Atenuado automáticamente ({liveState.bgmDuckPolicy})
            </div>
          )}
        </div>
      </div>

      <div className="solo-audio-center">
        <button
          className="btn btn-xs"
          disabled={!hasTrack}
          onClick={() =>
            void window.jaProyecciones.controlSoloAudio({ action: ch.playing ? 'pause' : 'play' })
          }
          title={ch.playing ? 'Pausar Solo audio' : 'Reproducir Solo audio'}
        >
          {ch.playing ? '⏸' : '▶'}
        </button>
        <button
          className="btn btn-xs"
          disabled={!hasTrack || !ch.playing}
          onClick={onFadeOutSoloAudio}
          title={`Bajar suavemente y pausar Solo audio (${Math.max(250, bgmFadeMs)} ms)`}
        >
          ↘ Fade
        </button>
        <button
          className="btn btn-xs"
          disabled={!hasTrack}
          onClick={() => void window.jaProyecciones.controlSoloAudio({ action: 'stop' })}
          title="Detener Solo audio"
        >
          ⏹
        </button>
        <button
          className={`btn btn-xs ${ch.loop ? 'btn-active-toggle' : ''}`}
          disabled={!hasTrack}
          onClick={() =>
            void window.jaProyecciones.controlSoloAudio({ action: 'loop', loop: !ch.loop })
          }
          title="Repetir pista"
        >
          🔁
        </button>

        <span className="mono" style={{ fontSize: 11, minWidth: 38, textAlign: 'right' }}>
          {formatDurationSeconds(ch.currentTime)}
        </span>
        <input
          type="range"
          className="range-slider"
          style={{ flex: 1 }}
          min={0}
          max={Math.max(1, ch.duration || 1)}
          step={0.5}
          disabled={!hasTrack || ch.duration <= 0}
          value={Math.min(ch.currentTime, Math.max(1, ch.duration || 1))}
          onChange={(e) =>
            void window.jaProyecciones.controlSoloAudio({
              action: 'seek',
              value: Number(e.target.value),
            })
          }
          aria-label="Progreso de Solo audio"
        />
        <span className="mono muted" style={{ fontSize: 11, minWidth: 38 }}>
          {formatDurationSeconds(ch.duration)}
        </span>
      </div>

      <div className="solo-audio-right">
        <button
          className={`btn btn-xs ${ch.muted ? 'btn-danger' : ''}`}
          onClick={() =>
            void window.jaProyecciones.controlSoloAudio({ action: 'mute', muted: !ch.muted })
          }
          title={ch.muted ? 'Activar audio' : 'Silenciar Solo audio'}
        >
          {ch.muted ? '🔇' : '🔊'}
        </button>
        <input
          type="range"
          className="range-slider"
          style={{ width: 78 }}
          min={0}
          max={1}
          step={0.02}
          value={ch.volume}
          onChange={(e) =>
            void window.jaProyecciones.controlSoloAudio({
              action: 'volume',
              value: Number(e.target.value),
            })
          }
          aria-label="Volumen de Solo audio"
        />
        <select
          className="select"
          style={{ padding: '3px 6px', fontSize: 11 }}
          value={liveState.bgmDuckPolicy}
          onChange={(e) =>
            void window.jaProyecciones.controlSoloAudio({
              action: 'duck-policy',
              duckPolicy: e.target.value as 'duck' | 'pause' | 'mix',
            })
          }
          title="Comportamiento cuando suena un video en Programa"
        >
          <option value="duck">Atenuar</option>
          <option value="pause">Pausar</option>
          <option value="mix">Mezclar</option>
        </select>
        <button
          className="btn btn-xs btn-danger"
          onClick={onStopAllAudio}
          title="Detener todo el audio (Ctrl+Shift+M)"
        >
          Silenciar todo
        </button>
        {!hasTrack && (
          <button
            className="btn btn-xs btn-ghost"
            onClick={() => setManualExpanded(false)}
            title="Minimizar barra Solo audio"
          >
            ▾
          </button>
        )}
      </div>
    </footer>
  );
};
