// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/renderer/components/PdfPageCanvas', () => ({
  PdfPageCanvas: () => null,
}));

import { App } from '../src/renderer/App';
import { createDefaultSettings, DEFAULT_BIBLE_STYLE } from '../src/shared/utils';
import type { LiveState } from '../src/shared/types';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('T39: Root <App /> full boot & mount smoke test (guards against React Hook order crashes)', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    Object.defineProperty(HTMLMediaElement.prototype, 'play', {
      configurable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
      configurable: true,
      value: vi.fn(),
    });

    const mockLiveState: LiveState = {
      outputs: [
        {
          id: 'out-local-rehearsal',
          displayId: null,
          label: 'Programa local',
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
          logoAssetId: null,
          logoMediaType: null,
          idleBackgroundAssetId: null,
          idleBackgroundMediaType: null,
          textCleared: false,
          transitionMs: 450,
          muted: false,
          volume: 1,
          loop: false,
          sessionId: null,
          lastError: null,
        },
      ],
      sessions: {},
      inspectedOutputId: 'out-local-rehearsal',
      selectedTargetOutputIds: ['out-local-rehearsal'],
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
        assetId: null,
        mediaUrl: null,
        title: null,
        playing: false,
        currentTime: 0,
        duration: 0,
        volume: 0.7,
        muted: false,
        loop: false,
        commandSeq: 0,
        lastCommand: null,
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

    (window as unknown as { jaProyecciones: Record<string, unknown> }).jaProyecciones = {
      getAppInfo: vi.fn().mockResolvedValue({
        version: '1.32.1',
        appId: 'mx.japroyecciones.lab',
        platform: 'win32',
        userDataPath: 'C:/tmp',
        isPortable: false,
        portableDataRoot: 'C:/tmp',
        customIconUrl: null,
        manualPdfAvailable: false,
        manualPdfUrl: null,
        recoveredFromSession: false,
      }),
      getSettings: vi.fn().mockResolvedValue(createDefaultSettings('C:/tmp')),
      getLiveState: vi.fn().mockResolvedValue(mockLiveState),
      listAssets: vi.fn().mockResolvedValue([]),
      listHymnalItems: vi.fn().mockResolvedValue([]),
      getScanDiagnostics: vi.fn().mockResolvedValue([]),
      listPrograms: vi.fn().mockResolvedValue([]),
      listPlaylists: vi.fn().mockResolvedValue([]),
      listCandidates: vi.fn().mockResolvedValue([]),
      listSlides: vi.fn().mockResolvedValue([]),
      listSongs: vi.fn().mockResolvedValue([]),
      listBibleVersions: vi.fn().mockResolvedValue([]),
      listBibleStyles: vi.fn().mockResolvedValue([DEFAULT_BIBLE_STYLE]),
      listCustomTemplates: vi.fn().mockResolvedValue([]),
      getRemoteControlStatus: vi.fn().mockResolvedValue({
        running: false,
        port: 43120,
        pinEnabled: true,
        pin: '2026',
        urls: [],
        primaryUrl: null,
        qrSvg: null,
        connectedClients: 0,
        clients: [],
        lastError: null,
      }),
      onLiveStateChanged: vi.fn(() => () => {}),
      onOperationProgress: vi.fn(() => () => {}),
      onDataChanged: vi.fn(() => () => {}),
      onRemoteControlStatusChanged: vi.fn(() => () => {}),
    };
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('transitions cleanly from initial null liveState to full console UI without crashing', async () => {
    await act(async () => {
      root.render(<App />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.querySelector('.app-shell')).toBeTruthy();
    expect(container.textContent).toContain('JA Proyecciones Lab');
    expect(container.textContent).toContain('Ministerios');
  });
});
