// =============================================================================
// JA PROYECCIONES LAB — Persistent Single Global Solo Audio Footer Bar
// =============================================================================

import React from 'react';
import type { LiveState } from '../../shared/types';
import { formatDurationSeconds } from '../../shared/utils';

interface Props {
  liveState: LiveState;
  onStopAllAudio: () => void;
}

export const SoloAudioFooterBar: React.FC<Props> = ({ liveState, onStopAllAudio }) => {
  const ch = liveState.soloAudioChannel;
  const hasTrack = Boolean(ch.mediaUrl);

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
      </div>
    </footer>
  );
};
