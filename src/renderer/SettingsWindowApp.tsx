// =============================================================================
// JA PROYECCIONES LAB — Independent Floating Settings Window Shell
// Opens in its own movable/resizable native Electron window so operator NEVER
// loses their active Himnario / Biblia / Presentaciones workspace!
// =============================================================================

import React, { useCallback, useEffect, useState } from 'react';
import type {
  BibleVersion,
  FolderScanDiagnostic,
  LiveState,
  OperationProgress,
  Settings,
} from '../shared/types';
import { createDefaultSettings, isEditableElement } from '../shared/utils';
import { ConfiguracionView } from './modules/ConfiguracionView';

export const SettingsWindowApp: React.FC = () => {
  const [settings, setSettings] = useState<Settings>(createDefaultSettings(''));
  const [liveState, setLiveState] = useState<LiveState | null>(null);
  const [bibleVersions, setBibleVersions] = useState<BibleVersion[]>([]);
  const [diagnostics, setDiagnostics] = useState<FolderScanDiagnostic[]>([]);
  const [opProgress, setOpProgress] = useState<OperationProgress | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [appInfo, setAppInfo] = useState<{
    version: string;
    appId: string;
    platform: string;
    userDataPath: string;
    isPortable: boolean;
    portableDataRoot: string;
    customIconUrl: string | null;
    recoveredFromSession: boolean;
  } | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const loadAll = useCallback(async () => {
    const [info, stg, live, bibles, diags] = await Promise.all([
      window.jaProyecciones.getAppInfo(),
      window.jaProyecciones.getSettings(),
      window.jaProyecciones.getLiveState(),
      window.jaProyecciones.listBibleVersions(),
      window.jaProyecciones.getScanDiagnostics(),
    ]);
    setAppInfo(info);
    setSettings(stg);
    setLiveState(live);
    setBibleVersions(bibles);
    setDiagnostics(diags);
  }, []);

  useEffect(() => {
    void loadAll();
    const unsubLive = window.jaProyecciones.onLiveStateChanged(setLiveState);
    const unsubProg = window.jaProyecciones.onOperationProgress((prog) => {
      setOpProgress(prog.active ? prog : null);
    });
    const unsubData = window.jaProyecciones.onDataChanged(() => {
      void loadAll();
    });
    return () => {
      unsubLive();
      unsubProg();
      unsubData();
    };
  }, [loadAll]);

  // Esc closes floating Settings window cleanly (unless typing in an input)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isEditableElement(document.activeElement)) {
        e.preventDefault();
        void window.jaProyecciones.closeSettingsWindow();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    document.title = 'Configuración — JA Proyecciones Lab';
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  if (!liveState) {
    return (
      <div
        style={{
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#061224',
          color: '#E2E8F0',
          fontSize: 13,
        }}
      >
        Cargando configuración...
      </div>
    );
  }

  return (
    <div style={{ height: '100vh', width: '100vw', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--bg-app)' }}>
      {opProgress && (
        <div className="op-progress-strip" role="status" aria-live="polite">
          <div className="op-progress-top">
            <strong>{opProgress.title}</strong>
            <span className="muted" style={{ fontSize: 11.5 }}>{opProgress.detail}</span>
            {opProgress.percent !== null && (
              <span className="mono" style={{ fontSize: 11.5, color: 'var(--accent-gold)', fontWeight: 700 }}>
                {opProgress.percent}%
              </span>
            )}
          </div>
          <div className="op-progress-track">
            <div
              className="op-progress-fill"
              style={{ width: `${Math.max(6, opProgress.percent ?? 35)}%` }}
            />
          </div>
        </div>
      )}

      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <ConfiguracionView
          settings={settings}
          liveState={liveState}
          bibleVersions={bibleVersions}
          diagnostics={diagnostics}
          appInfo={appInfo}
          onUpdateSettings={async (patch) => {
            setSettings(await window.jaProyecciones.updateSettings(patch));
          }}
          onRefreshAll={loadAll}
          onNotify={notify}
        />
      </div>

      {toast && <div className="toast-pill">{toast}</div>}
    </div>
  );
};
