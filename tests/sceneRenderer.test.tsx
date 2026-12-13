// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/renderer/components/PdfPageCanvas', () => ({
  PdfPageCanvas: () => null,
}));
import { SceneRenderer } from '../src/projection/SceneRenderer';
import type { PlaybackSession, ScenePayload } from '../src/shared/types';

// Let React 19 know we are in an act()-enabled test environment
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('T34: SceneRenderer crossfade from video/image idle background NEVER gets stuck invisible on IPC re-renders', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    // Stub HTMLMediaElement.play/pause in jsdom
    Object.defineProperty(HTMLMediaElement.prototype, 'play', {
      configurable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
      configurable: true,
      value: vi.fn(),
    });
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
  });

  it('completes crossfade to opacity 1 and unmounts outgoing idle video even when cloned scene updates arrive every 5ms', () => {
    const idleVideoUrl = 'ja-media://asset/bg-video-iglesia';
    const makeHymnScene = (): ScenePayload => ({
      id: 'hymn-004',
      label: '004 · Alabanzas sin cesar',
      type: 'asset-video',
      assetId: 'hymn-004',
      mediaUrl: 'ja-media://hymnal-item/hymn-004',
      aspectFit: 'contain',
    });
    const makeSession = (currentTime: number): PlaybackSession => ({
      id: 'sess-1',
      mediaUrl: 'ja-media://hymnal-item/hymn-004',
      title: '004 · Alabanzas sin cesar',
      playing: true,
      currentTime,
      duration: 180,
      targetOutputIds: ['local'],
      commandSeq: 1,
      lastCommand: 'play',
      seekTarget: 0,
    });

    // 1. Start on animated video idle background (no active scene)
    act(() => {
      root.render(
        <SceneRenderer
          scene={null}
          idleBackgroundUrl={idleVideoUrl}
          idleBackgroundMediaType="video"
          isPublicOutput={true}
          transitionMs={500}
          session={null}
        />
      );
    });
    expect(container.querySelector('video')?.getAttribute('src')).toBe(idleVideoUrl);

    // 2. Project hymn video (starts A/B crossfade)
    act(() => {
      root.render(
        <SceneRenderer
          scene={makeHymnScene()}
          idleBackgroundUrl={idleVideoUrl}
          idleBackgroundMediaType="video"
          isPublicOutput={true}
          transitionMs={500}
          session={makeSession(0)}
        />
      );
    });

    // 3. Simulate rapid IPC live:stateChanged ticks (new cloned `scene` object every 5ms!)
    for (let i = 1; i <= 6; i++) {
      act(() => {
        vi.advanceTimersByTime(5);
        root.render(
          <SceneRenderer
            scene={makeHymnScene()}
            idleBackgroundUrl={idleVideoUrl}
            idleBackgroundMediaType="video"
            isPublicOutput={true}
            transitionMs={500}
            session={makeSession(i * 0.05)}
          />
        );
      });
    }

    // 4. Advance past fallback reveal (36ms) -> incoming active layer MUST be opacity 1!
    act(() => {
      vi.advanceTimersByTime(50);
    });
    const activeLayer = container.querySelector('[data-testid="scene-active-layer"]') as HTMLDivElement;
    expect(activeLayer).toBeTruthy();
    expect(activeLayer.style.opacity).toBe('1');

    // 5. Advance past full transitionMs + 90ms -> outgoing idle video layer MUST be cleanly unmounted!
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(container.querySelector('[data-testid="scene-outgoing-layer"]')).toBeNull();
    const videos = container.querySelectorAll('video');
    expect(videos.length).toBe(1);
    expect(videos[0].getAttribute('src')).toBe('ja-media://hymnal-item/hymn-004');
  });
});
