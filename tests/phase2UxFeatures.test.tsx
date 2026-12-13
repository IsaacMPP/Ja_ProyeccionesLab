// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { matchesShortcut } from '../src/shared/shortcuts';
import { SoloAudioFooterBar } from '../src/renderer/components/SoloAudioFooterBar';
import { CommandPalette } from '../src/renderer/components/CommandPalette';
import { createDefaultSettings, DEFAULT_BIBLE_STYLE } from '../src/shared/utils';
import type { HymnalMediaItem, LiveState } from '../src/shared/types';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeLiveState(playing = false, mediaUrl: string | null = null): LiveState {
  return {
    outputs: [],
    sessions: {},
    inspectedOutputId: '',
    selectedTargetOutputIds: [],
    previewScene: null,
    activeProgramId: null,
    selectedBlockId: null,
    selectedCueId: null,
    liveCueId: null,
    transitionMs: 450,
    masterVolume: 0.9,
    rehearsalMode: false,
    outputsLocked: false,
    bgmDuckingActive: false,
    bgmDuckPolicy: 'duck',
    soloAudioChannel: {
      assetId: mediaUrl ? 'aud-1' : null,
      mediaUrl,
      title: mediaUrl ? 'Música de preludio' : null,
      playing,
      currentTime: 12,
      duration: 180,
      volume: 0.7,
      muted: false,
      loop: false,
      commandSeq: 1,
      lastCommand: playing ? 'play' : null,
      seekTarget: 0,
    },
    playlistRuntime: {
      activePlaylistId: null,
      activeEntryId: null,
      currentIndex: -1,
      playing: false,
      lastStatusMessage: null,
    },
    lastError: null,
    displayWarning: null,
    stateVersion: 1,
  };
}

describe('T37: Phase 2 UX & Booth Workflow Suite (v1.31.0)', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('matches configurable shortcuts accurately without colliding Shift+F10 and F10', () => {
    expect(matchesShortcut({ key: 'F9' }, 'F9')).toBe(true);
    expect(matchesShortcut({ key: 'F10' }, 'F10')).toBe(true);
    expect(matchesShortcut({ key: 'F10', shiftKey: true }, 'F10')).toBe(false);
    expect(matchesShortcut({ key: 'F10', shiftKey: true }, 'Shift+F10')).toBe(true);
    expect(matchesShortcut({ key: 'ArrowRight', ctrlKey: true }, 'Ctrl+ArrowRight')).toBe(true);
    expect(matchesShortcut({ key: 'ArrowRight', metaKey: true }, 'Ctrl+ArrowRight')).toBe(true);
    expect(matchesShortcut({ key: 'm', ctrlKey: true, shiftKey: true }, 'Ctrl+Shift+M')).toBe(true);
    expect(matchesShortcut({ key: 'm', ctrlKey: true, shiftKey: false }, 'Ctrl+Shift+M')).toBe(false);
  });

  it('auto-collapses SoloAudioFooterBar when idle and shows Fade button when playing', () => {
    const onFade = vi.fn();
    const onStopAll = vi.fn();

    act(() => {
      root.render(
        <SoloAudioFooterBar
          liveState={makeLiveState(false, null)}
          bgmFadeMs={800}
          onFadeOutSoloAudio={onFade}
          onStopAllAudio={onStopAll}
        />
      );
    });
    const footerIdle = container.querySelector('footer.solo-audio-bar');
    expect(footerIdle?.classList.contains('is-collapsed')).toBe(true);

    // When a track is actively playing, bar auto-expands and exposes the Fade button
    act(() => {
      root.render(
        <SoloAudioFooterBar
          liveState={makeLiveState(true, 'ja-media://asset/aud-1')}
          bgmFadeMs={800}
          onFadeOutSoloAudio={onFade}
          onStopAllAudio={onStopAll}
        />
      );
    });
    const footerActive = container.querySelector('footer.solo-audio-bar');
    expect(footerActive?.classList.contains('is-collapsed')).toBe(false);
    const fadeBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Fade')
    );
    expect(fadeBtn).toBeTruthy();
    expect(fadeBtn?.disabled).toBe(false);
    act(() => {
      fadeBtn?.click();
    });
    expect(onFade).toHaveBeenCalledTimes(1);
  });

  it('finds hymns instantly in CommandPalette and publishes on button click', () => {
    const onPrepare = vi.fn();
    const onPublish = vi.fn();
    const onClose = vi.fn();
    const hymnalItems: HymnalMediaItem[] = [
      {
        id: 'himnario:412',
        collectionId: 'himnario',
        number: 412,
        numberLabel: '412',
        title: 'Todas las promesas',
        fileName: '412 Todas las promesas.mp4',
        extension: '.mp4',
        rootPath: 'C:/himnos',
        relativePath: '412.mp4',
        mediaType: 'video',
        mimeType: 'video/mp4',
        fileSize: 5000,
        mtimeMs: 1,
        playbackCompatible: true,
      },
    ];

    act(() => {
      root.render(
        <CommandPalette
          open={true}
          onClose={onClose}
          settings={createDefaultSettings('')}
          hymnalItems={hymnalItems}
          assets={[]}
          slides={[]}
          customTemplates={[]}
          bibleVersions={[]}
          bibleStyles={[DEFAULT_BIBLE_STYLE]}
          onPrepareScene={onPrepare}
          onPublishScene={onPublish}
          onPlaySoloAudio={vi.fn()}
          onNotify={vi.fn()}
        />
      );
    });

    const input = container.querySelector('input.cmdk-input') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(container.textContent).toContain('Todas las promesas');

    // Click the Proyectar button on the hymn item
    const pubBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '▶'
    );
    expect(pubBtn).toBeTruthy();
    act(() => {
      pubBtn?.click();
    });
    expect(onPrepare).toHaveBeenCalledTimes(1);
    expect(onPublish).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
