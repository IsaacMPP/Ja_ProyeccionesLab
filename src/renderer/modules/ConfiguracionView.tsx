// =============================================================================
// JA PROYECCIONES LAB — Módulo Configuración en 9 Pestañas (CFG-01, CFG-02, CFG-03)
// Pantallas | Audio | Bibliotecas | Biblias | Reproducción | Marca y diseños |
// Atajos | Datos y respaldo | Diagnóstico (con Copiar diagnóstico anonimizable)
// =============================================================================

import React, { useEffect, useState } from 'react';
import type {
  BibleVersion,
  FolderScanDiagnostic,
  HymnEndBehavior,
  LiveState,
  OutputRole,
  Settings,
} from '../../shared/types';
import { createDefaultSettings } from '../../shared/utils';
import jaLogoOficial from '../assets/ja-logo-oficial.png';

type ConfigTab =
  | 'pantallas'
  | 'audio'
  | 'bibliotecas'
  | 'biblias'
  | 'reproduccion'
  | 'marca'
  | 'atajos'
  | 'datos'
  | 'diagnostico'
  | 'acerca';

const TABS: { id: ConfigTab; icon: string; label: string; keywords: string }[] = [
  { id: 'pantallas', icon: '🖥', label: 'Pantallas', keywords: 'proyector monitor resolucion salida hdmi spacedesk' },
  { id: 'audio', icon: '🔊', label: 'Audio', keywords: 'volumen bocinas dispositivo solo audio atenuar' },
  { id: 'bibliotecas', icon: '📁', label: 'Bibliotecas', keywords: 'carpetas portable usb himnario multimedia sincronizar' },
  { id: 'biblias', icon: '📖', label: 'Biblias', keywords: 'fsb json csv importar traduccion version' },
  { id: 'reproduccion', icon: '▶', label: 'Reproducción', keywords: 'transicion fundido corte doble clic fin himno fondo video' },
  { id: 'marca', icon: '🎨', label: 'Marca y diseños', keywords: 'icono logo fondo reposo background video animado tema contraste apariencia' },
  { id: 'atajos', icon: '⌨', label: 'Atajos', keywords: 'teclado f9 f10 flechas acceso rapido' },
  { id: 'datos', icon: '💾', label: 'Datos y respaldo', keywords: 'sqlite carpeta datos backup portable' },
  { id: 'diagnostico', icon: '🩺', label: 'Diagnóstico', keywords: 'reporte error log copiar escaneo' },
  { id: 'acerca', icon: 'ℹ', label: 'Acerca de', keywords: 'acerca de autor creador isaac manuel perez pavia historia proposito iglesia cabina version' },
];

interface Props {
  settings: Settings;
  liveState: LiveState;
  bibleVersions: BibleVersion[];
  diagnostics: FolderScanDiagnostic[];
  appInfo: {
    version: string;
    appId: string;
    platform: string;
    userDataPath: string;
    isPortable: boolean;
    portableDataRoot: string;
    customIconUrl: string | null;
    recoveredFromSession: boolean;
  } | null;
  onUpdateSettings: (patch: Partial<Settings>) => Promise<void>;
  onRefreshAll: () => Promise<void>;
  onCloseWindow?: () => void;
  onNotify: (msg: string) => void;
}

export const ConfiguracionView: React.FC<Props> = ({
  settings,
  liveState,
  bibleVersions,
  diagnostics,
  appInfo,
  onUpdateSettings,
  onRefreshAll,
  onCloseWindow,
  onNotify,
}) => {
  const [tab, setTab] = useState<ConfigTab>('pantallas');
  const [settingsSearch, setSettingsSearch] = useState('');
  const [audioDevices, setAudioDevices] = useState<{ deviceId: string; label: string }[]>([]);
  const [redactPaths, setRedactPaths] = useState(true);

  const visibleTabs = settingsSearch.trim()
    ? TABS.filter((t) =>
        `${t.label} ${t.keywords}`.toLowerCase().includes(settingsSearch.trim().toLowerCase())
      )
    : TABS;

  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    navigator.mediaDevices
      .enumerateDevices()
      .then((devs) => {
        const outs = devs
          .filter((d) => d.kind === 'audiooutput')
          .map((d, i) => ({
            deviceId: d.deviceId,
            label: d.label || `Salida de audio ${i + 1}`,
          }));
        setAudioDevices(outs);
      })
      .catch(() => {});
  }, []);

  const sanitize = (p: string) =>
    redactPaths ? p.replace(/C:\\Users\\[^\\]+/gi, 'C:\\Users\\<usuario>') : p;

  const buildDiagnosticReport = () => {
    const physicalOutputs = liveState.outputs.filter((o) => !o.isLocalProgram);
    const lines = [
      `=== DIAGNÓSTICO LOCAL — JA PROYECCIONES LAB ===`,
      `Versión: ${appInfo?.version ?? '1.0.0-lab.1'} | AppID: ${appInfo?.appId ?? 'mx.japroyecciones.lab'}`,
      `Plataforma: ${appInfo?.platform ?? 'win32'} | Datos: ${sanitize(appInfo?.userDataPath ?? '')}`,
      `Bloqueo de salidas: ${liveState.outputsLocked ? 'ACTIVO' : 'Desactivado'} | Modo ensayo: ${liveState.rehearsalMode ? 'ON' : 'OFF'}`,
      ``,
      `--- PANTALLAS DETECTADAS (${physicalOutputs.length} físicas) ---`,
      ...liveState.outputs.map(
        (o) =>
          `- ${o.label} | rol=${o.role} | local=${Boolean(o.isLocalProgram)} | ${o.width}x${o.height} | escala=${o.scaleFactor} | conectada=${o.connected} | abierta=${o.visible} | audio=${o.muted ? 'mudo' : 'activo'}`
      ),
      ``,
      `--- AUDIO ---`,
      `Dispositivo: ${settings.audioOutputDeviceId} | Volumen maestro: ${Math.round(settings.masterVolume * 100)}% | Política Solo audio: ${liveState.bgmDuckPolicy}`,
      `Solo audio activo: ${liveState.soloAudioChannel.playing ? liveState.soloAudioChannel.title : 'inactivo'}`,
      ``,
      `--- BIBLIAS INSTALADAS (${bibleVersions.length}) ---`,
      ...bibleVersions.map((b) => `- ${b.abbreviation}: ${b.name} (${b.verseCount} versículos · fuente: ${b.source})`),
      ``,
      `--- ESCANEOS DE CARPETAS (${diagnostics.length}) ---`,
      ...diagnostics.map(
        (d) =>
          `- [${d.collectionId}] ${sanitize(d.chosenPath)} -> compatibles=${d.compatibleCount}, incompatibles=${d.incompatibleCount}, errores=${d.errors.length}`
      ),
    ];
    return lines.join('\n');
  };

  return (
    <div className="module-shell">
      {/* FIXED FREESHOW-STYLE SETTINGS HEADER */}
      <div className="module-sticky-bar">
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 className="panel-title">⚙ Configuración del Sistema</h2>
            <p className="panel-subtitle">
              {appInfo
                ? `${appInfo.isPortable ? 'MODO PORTABLE · ' : ''}v${appInfo.version} · ${appInfo.userDataPath}`
                : 'Entorno aislado JA Proyecciones Lab'}
            </p>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <div className="search-input-wrap" style={{ width: 'min(100%, 270px)' }}>
              <span className="search-input-icon">🔍</span>
              <input
                className="input search-input-field"
                placeholder="Buscar ajuste (icono, audio, USB...)"
                value={settingsSearch}
                onChange={(e) => {
                  const q = e.target.value;
                  setSettingsSearch(q);
                  if (q.trim()) {
                    const match = TABS.find((t) =>
                      `${t.label} ${t.keywords}`.toLowerCase().includes(q.trim().toLowerCase())
                    );
                    if (match) setTab(match.id);
                  }
                }}
              />
              {settingsSearch && (
                <button className="search-clear-btn" onClick={() => setSettingsSearch('')}>
                  ✕
                </button>
              )}
            </div>
            {onCloseWindow && (
              <button
                className="btn btn-sm"
                onClick={onCloseWindow}
                title="Cerrar ventana de Configuración (Esc)"
              >
                ✕ Cerrar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* FREESHOW 2-PANE SETTINGS LAYOUT: Fixed Left Categories + Independent Right Scroll */}
      <div className="settings-layout">
        <aside className="settings-sidebar" aria-label="Categorías de configuración">
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              className={`settings-nav-item ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              <span>{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </aside>

        <div className="settings-content-scroll">
          {/* 1. PANTALLAS */}
          {tab === 'pantallas' && (
            <div className="panel col">
              <div className="between" style={{ flexWrap: 'wrap', gap: 6 }}>
                <strong>Monitores físicos detectados y roles (1:1)</strong>
                <button className="btn btn-xs" onClick={() => void window.jaProyecciones.identifyDisplays()}>
                  Identificar pantallas
                </button>
              </div>
              <div className="notice-banner">
                Cambiar roles afecta inmediatamente la asignación de salidas. La pantalla principal de Windows queda reservada como Operador por seguridad (OUT-01).
              </div>
              <div className="table-scroll-wrap">
                <table className="data-table">
            <thead>
              <tr>
                <th>Pantalla</th>
                <th>Resolución / Escala</th>
                <th>Rol</th>
                <th>Audio</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {liveState.outputs.map((out) => (
                <tr key={out.id}>
                  <td style={{ fontWeight: 600 }}>{out.label}</td>
                  <td>
                    {out.width}×{out.height} ({Math.round(out.scaleFactor * 100)}%)
                  </td>
                  <td>
                    {out.isLocalProgram ? (
                      <span className="badge badge-gold">Programa local · ensayo</span>
                    ) : (
                      <select
                        className="select"
                        value={out.role}
                        onChange={(e) =>
                          void window.jaProyecciones.setOutputAction(out.id, {
                            type: 'set-role',
                            role: e.target.value as OutputRole,
                          })
                        }
                      >
                        <option value="operator">Operador (protegida)</option>
                        <option value="principal">Principal JA (con audio)</option>
                        <option value="auxiliary">Auxiliar (silenciosa por defecto)</option>
                      </select>
                    )}
                  </td>
                  <td>{out.muted ? 'Silenciada' : 'Con audio'}</td>
                  <td>
                    <span className={`badge ${out.connected ? 'badge-live' : 'badge-warn'}`}>
                      {out.isLocalProgram
                        ? 'Consola interna'
                        : out.connected
                        ? out.visible
                          ? 'Abierta'
                          : 'Conectada'
                        : 'Desconectada'}
                    </span>
                  </td>
                </tr>
              ))}
                </tbody>
              </table>
              </div>
            </div>
          )}

      {/* 2. AUDIO */}
      {tab === 'audio' && (
        <div className="panel col">
          <strong>Dispositivo de audio, volúmenes y política de Solo audio</strong>
          <div className="notice-banner notice-warn">
            Aviso: cambiar el dispositivo de salida afecta la ruta acústica pública activa (CFG-01).
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div className="col" style={{ gap: 6 }}>
              <label style={{ fontSize: 11.5, fontWeight: 700 }}>Dispositivo real del sistema</label>
              <select
                className="select"
                value={settings.audioOutputDeviceId}
                onChange={(e) => void onUpdateSettings({ audioOutputDeviceId: e.target.value })}
              >
                <option value="default">Predeterminado de Windows</option>
                {audioDevices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label}
                  </option>
                ))}
              </select>
              <label style={{ fontSize: 11.5 }}>
                Volumen maestro: {Math.round(settings.masterVolume * 100)}%
              </label>
              <input
                type="range"
                className="range-slider"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => void onUpdateSettings({ masterVolume: Number(e.target.value) })}
              />
            </div>

            <div className="col" style={{ gap: 6 }}>
              <label style={{ fontSize: 11.5, fontWeight: 700 }}>
                Política cuando entra Solo audio sobre video público (AUD-02)
              </label>
              <select
                className="select"
                value={liveState.bgmDuckPolicy}
                onChange={(e) => {
                  const p = e.target.value as 'duck' | 'pause' | 'mix';
                  void window.jaProyecciones.controlSoloAudio({ action: 'duck-policy', duckPolicy: p });
                  void onUpdateSettings({ bgmDuckPolicy: p });
                }}
              >
                <option value="pause">Silenciar temporalmente video público y restaurar si sigue misma sesión</option>
                <option value="duck">Atenuar Solo audio automáticamente (ducking)</option>
                <option value="mix">Mezclar ambas pistas bajo control manual</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* 3. BIBLIOTECAS */}
      {tab === 'bibliotecas' && (
        <div className="panel col">
          <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <strong>Carpetas internas portables y vínculos externos</strong>
            <div className="row-wrap" style={{ gap: 6 }}>
              <button
                className="btn btn-sm btn-primary"
                onClick={() => void window.jaProyecciones.openPortableFolder()}
              >
                📂 Abrir carpeta JA-Proyecciones-Datos
              </button>
              <button
                className="btn btn-sm btn-live"
                onClick={async () => {
                  const res = await window.jaProyecciones.syncPortableFolders();
                  await onRefreshAll();
                  onNotify(
                    `Carpetas sincronizadas: +${res.importedBiblesCount} Biblia(s), ${res.hymnalCount} himnos, ${res.cantosCount} cantos, +${res.multimediaAddedCount} multimedia.`
                  );
                }}
              >
                ↻ Sincronizar carpetas internas
              </button>
            </div>
          </div>
          <div className="notice-banner">
            Modo actual: <strong>{appInfo?.isPortable ? 'Portable autocontenido' : 'Instalado'}</strong> · Raíz interna:{' '}
            <span className="mono">{appInfo?.portableDataRoot}</span>. Copia tus archivos en las carpetas numeradas (01-Biblias a 07-Presentaciones-PDF) y pulsa Sincronizar.
          </div>
          <div className="row-wrap" style={{ gap: 8 }}>
            <button
              className="btn btn-sm"
              onClick={async () => {
                const folder = await window.jaProyecciones.selectFolder('Seleccionar carpeta raíz del inventario ceremonial');
                if (!folder) return;
                const res = await window.jaProyecciones.scanCeremonialLibrary(folder);
                await onRefreshAll();
                onNotify(`Escaneo ceremonial: ${res.matchedCatalogCount}/22 detectados.`);
              }}
            >
              Vincular / Escanear otra carpeta ceremonial
            </button>
          </div>
          <div className="col" style={{ gap: 4, fontSize: 12 }}>
            <div><strong>Ceremonial:</strong> <span className="mono">{settings.libraryRoot || 'No vinculada'}</span></div>
            <div><strong>Himnario ({settings.hymnalRoots.length}):</strong> <span className="mono">{settings.hymnalRoots.join(' ; ') || 'Ninguna'}</span></div>
            <div><strong>Cantos Juveniles ({settings.cantosRoots.length}):</strong> <span className="mono">{settings.cantosRoots.join(' ; ') || 'Ninguna'}</span></div>
            <div><strong>Multimedia ({settings.multimediaRoots.length}):</strong> <span className="mono">{settings.multimediaRoots.join(' ; ') || 'Ninguna'}</span></div>
          </div>
        </div>
      )}

      {/* 4. BIBLIAS */}
      {tab === 'biblias' && (
        <div className="panel col">
          <div className="between">
            <strong>Versiones bíblicas locales instaladas ({bibleVersions.length})</strong>
            <button
              className="btn btn-sm btn-primary"
              onClick={async () => {
                try {
                  const imp = await window.jaProyecciones.importBibleVersionFile();
                  if (imp) {
                    await onRefreshAll();
                    onNotify(`Importación completada: ${imp.abbreviation} (${imp.verseCount} versículos).`);
                  }
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Error al importar.');
                }
              }}
            >
              + Importar Biblias (.fsb / .json / .csv)
            </button>
          </div>
          {bibleVersions.length === 0 ? (
            <div className="muted">No hay versiones bíblicas locales instaladas.</div>
          ) : (
            <div className="table-scroll-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Abrev.</th>
                  <th>Nombre</th>
                  <th>Versículos</th>
                  <th>Fuente</th>
                  <th style={{ width: 90 }}>Acción</th>
                </tr>
              </thead>
              <tbody>
                {bibleVersions.map((b) => (
                  <tr key={b.id}>
                    <td><span className="badge badge-gold">{b.abbreviation}</span></td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{b.name}</div>
                      <div className="muted" style={{ fontSize: 10.5 }}>{b.copyrightNotice}</div>
                    </td>
                    <td>{b.verseCount}</td>
                    <td className="mono" style={{ fontSize: 11 }}>{b.source}</td>
                    <td>
                      <button
                        className="btn btn-xs btn-danger"
                        onClick={async () => {
                          if (!window.confirm(`¿Eliminar vínculo local de «${b.name}»?`)) return;
                          await window.jaProyecciones.deleteBibleVersion(b.id);
                          await onRefreshAll();
                          onNotify(`Versión «${b.abbreviation}» eliminada.`);
                        }}
                      >
                        Quitar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </div>
      )}

      {/* 5. REPRODUCCIÓN */}
      {tab === 'reproduccion' && (
        <div className="panel col">
          <strong>Políticas de reproducción (preferencias futuras; no alteran emisión actual)</strong>
          <label className="row" style={{ fontSize: 12, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={settings.doubleClickToProject}
              onChange={(e) => void onUpdateSettings({ doubleClickToProject: e.target.checked })}
            />
            Permitir publicar con doble clic (desactivado por defecto por seguridad — CORE-03)
          </label>
          <div className="row" style={{ gap: 8 }}>
            <label style={{ fontSize: 12 }}>Al terminar un himno o video (HIM-04):</label>
            <select
              className="select"
              value={settings.hymnEndBehavior}
              onChange={(e) => void onUpdateSettings({ hymnEndBehavior: e.target.value as HymnEndBehavior })}
            >
              <option value="idle-background">Mostrar imagen de fondo de reposo asignada</option>
              <option value="hold-last-frame">Detener y mantener último cuadro</option>
              <option value="black">Pasar a negro limpio</option>
              <option value="prepare-next">Preparar siguiente en Vista Previa</option>
            </select>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <label style={{ fontSize: 12 }}>Ajuste de imagen/video por defecto:</label>
            <select
              className="select"
              value={settings.defaultAspectFit}
              onChange={(e) =>
                void onUpdateSettings({ defaultAspectFit: e.target.value as 'contain' | 'cover' })
              }
            >
              <option value="contain">Contener completo (sin recorte ni deformación)</option>
              <option value="cover">Cubrir pantalla 16:9 (recorte voluntario)</option>
            </select>
          </div>
        </div>
      )}

      {/* 6. MARCA Y DISEÑOS */}
      {tab === 'marca' && (
        <div className="col" style={{ gap: 10 }}>
          <div className="panel col">
            <strong>Icono del sistema (ventana, barra de tareas de Windows y cabecera)</strong>
            <div className="row-wrap" style={{ gap: 12 }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 10,
                  background: '#0A1F3C',
                  border: '1px solid var(--accent-gold)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}
              >
                {appInfo?.customIconUrl ? (
                  <img
                    src={appInfo.customIconUrl}
                    alt="Icono actual"
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                ) : (
                  <span style={{ fontWeight: 800, fontSize: 22, color: 'var(--accent-gold)' }}>JA</span>
                )}
              </div>
              <div className="col" style={{ gap: 6, flex: 1 }}>
                <div className="row-wrap" style={{ gap: 6 }}>
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={async () => {
                      const res = await window.jaProyecciones.pickCustomAppIcon();
                      if (res.ok) {
                        await onRefreshAll();
                        onNotify('Icono del sistema actualizado en ventana, barra de tareas y cabecera.');
                      }
                    }}
                  >
                    Cambiar icono del sistema (.png / .ico)
                  </button>
                  <button
                    className="btn btn-sm"
                    disabled={!appInfo?.customIconUrl}
                    onClick={async () => {
                      await window.jaProyecciones.resetCustomAppIcon();
                      await onRefreshAll();
                      onNotify('Icono predeterminado restaurado.');
                    }}
                  >
                    Restaurar icono predeterminado
                  </button>
                </div>
                <span className="muted" style={{ fontSize: 11.5 }}>
                  El icono elegido se copia a <span className="mono">08-Iconos/</span> y se aplica de inmediato al abrir la app y en la barra de tareas de Windows.
                </span>
              </div>
            </div>
          </div>

          <div className="panel col">
            <strong>Fondo de reposo y al terminar videos (evita pantalla negra)</strong>
            <div className="row-wrap" style={{ gap: 12, alignItems: 'center' }}>
              <div
                style={{
                  width: 112,
                  height: 63,
                  borderRadius: 8,
                  background: '#050E1E',
                  border: settings.defaultIdleBackgroundAssetId
                    ? '1.5px solid #10B981'
                    : '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                {settings.defaultIdleBackgroundAssetId ? (
                  liveState.outputs.some((o) => o.idleBackgroundMediaType === 'video') ? (
                    <video
                      src={`ja-media://asset/${encodeURIComponent(settings.defaultIdleBackgroundAssetId)}`}
                      autoPlay
                      loop
                      muted
                      playsInline
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <img
                      src={`ja-media://asset/${encodeURIComponent(settings.defaultIdleBackgroundAssetId)}`}
                      alt="Fondo de reposo"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  )
                ) : (
                  <span className="muted" style={{ fontSize: 10.5, textAlign: 'center', padding: 4 }}>
                    Sin fondo
                  </span>
                )}
              </div>
              <div className="col" style={{ gap: 6, flex: 1 }}>
                <div className="row-wrap" style={{ gap: 6 }}>
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={async () => {
                      const picked = await window.jaProyecciones.pickBackgroundImageFile();
                      if (!picked) return;
                      await onUpdateSettings({
                        defaultIdleBackgroundAssetId: picked.id,
                        hymnEndBehavior: 'idle-background',
                      });
                      await onRefreshAll();
                      onNotify(`Fondo de reposo «${picked.displayName}» asignado.`);
                    }}
                  >
                    🖼 Elegir imagen o video de fondo...
                  </button>
                  <button
                    className="btn btn-sm"
                    disabled={!settings.defaultIdleBackgroundAssetId}
                    onClick={async () => {
                      await onUpdateSettings({ defaultIdleBackgroundAssetId: null });
                      onNotify('Fondo de reposo quitado.');
                    }}
                  >
                    Quitar fondo
                  </button>
                </div>
                <span className="muted" style={{ fontSize: 11.5 }}>
                  Esta imagen o video en bucle silencioso se mostrará con fundido suave al terminar cualquier video/himno o cuando Programa esté vacío (el botón <strong>Negro F10</strong> siempre conserva prioridad). También puedes asignarlo con clic derecho desde <strong>Multimedia</strong> o en <strong>Fondos</strong>.
                </span>
              </div>
            </div>
          </div>

          <div className="panel col">
            <strong>Apariencia de la consola (privado; nunca modifica pantalla pública)</strong>
            <div className="row-wrap" style={{ gap: 8 }}>
              <label style={{ fontSize: 12 }}>Tema visual:</label>
              <select
                className="select"
                value={settings.theme}
                onChange={(e) =>
                  void onUpdateSettings({ theme: e.target.value as 'dark' | 'high-contrast' })
                }
              >
                <option value="dark">Oscuro institucional (Azul marino + Dorado)</option>
                <option value="high-contrast">Alto contraste (Cabina iluminada)</option>
              </select>
              <button
                className="btn btn-xs"
                onClick={async () => {
                  await onUpdateSettings({ theme: 'dark', defaultAspectFit: 'contain' });
                  onNotify('Apariencia restablecida sin afectar bibliotecas ni programas.');
                }}
              >
                Restablecer apariencia
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. ATAJOS */}
      {tab === 'atajos' && (
        <div className="panel col">
          <div className="between">
            <strong>Atajos protegidos del operador (nunca se disparan al escribir en campos)</strong>
            <button
              className="btn btn-xs"
              onClick={async () => {
                const def = createDefaultSettings(settings.managedMediaRoot);
                await onUpdateSettings({ shortcuts: def.shortcuts });
                onNotify('Atajos restablecidos a valores predeterminados.');
              }}
            >
              Restablecer atajos
            </button>
          </div>
          <div className="table-scroll-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Acción</th>
                <th>Combinación</th>
                <th>Protección</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Proyectar Vista Previa a destinos marcados</td>
                <td><span className="badge badge-gold">F9</span></td>
                <td>Bloqueada si Salidas están bloqueadas o en campo de texto</td>
              </tr>
              <tr>
                <td>Pantalla negra reversible</td>
                <td><span className="badge badge-danger">F10</span></td>
                <td>Solo salida inspeccionada; bloqueada si candado activo</td>
              </tr>
              <tr>
                <td>Cue anterior / siguiente del Programa</td>
                <td><span className="badge">Ctrl + ← / →</span></td>
                <td>Prepara en Vista Previa; no dispara en inputs</td>
              </tr>
              <tr>
                <td>Avanzar / retroceder versículo (en Biblia)</td>
                <td><span className="badge">← / →</span></td>
                <td>Solo previa o Programa si «Seguir en Programa» está armado</td>
              </tr>
              <tr>
                <td>Detener todo el audio</td>
                <td><span className="badge">Ctrl + Shift + M</span></td>
                <td>Inmediato; no limpia imagen visual</td>
              </tr>
              <tr>
                <td>Cerrar monitor ampliado</td>
                <td><span className="badge">Esc</span></td>
                <td>Nunca cancela el culto ni limpia Programa</td>
              </tr>
                </tbody>
              </table>
              </div>
            </div>
          )}

      {/* 8. DATOS Y RESPALDO */}
      {tab === 'datos' && (
        <div className="panel col">
          <strong>Almacenamiento atómico SQLite y Respaldo local (CFG-03)</strong>
          <div className="notice-banner">
            El respaldo guarda configuración, programas, listas, estilos bíblicos y referencias sin copiar ni modificar tus archivos multimedia originales del disco.
          </div>
          <div className="row-wrap" style={{ gap: 8 }}>
            <button
              className="btn btn-sm btn-primary"
              onClick={async () => {
                const res = await window.jaProyecciones.exportBackup();
                if (res) {
                  onNotify(`Respaldo exportado (${Math.round(res.sizeBytes / 1024)} KB): ${res.filePath}`);
                }
              }}
            >
              Exportar respaldo (.json)
            </button>
            <button
              className="btn btn-sm btn-warn"
              onClick={async () => {
                if (!window.confirm('¿Restaurar un respaldo local? Se conservarán tus archivos de disco intactos.')) return;
                const res = await window.jaProyecciones.restoreBackup();
                if (res.ok) await onRefreshAll();
                onNotify(res.message);
              }}
            >
              Importar / Restaurar respaldo
            </button>
          </div>
        </div>
      )}

      {/* 9. DIAGNÓSTICO */}
      {tab === 'diagnostico' && (
        <div className="panel col">
          <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <strong>Diagnóstico local de pantallas, audio y bibliotecas (CFG-02)</strong>
            <div className="row" style={{ gap: 8 }}>
              <label className="row" style={{ fontSize: 12, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={redactPaths}
                  onChange={(e) => setRedactPaths(e.target.checked)}
                />
                Ocultar nombre de usuario en rutas
              </label>
              <button
                className="btn btn-sm btn-primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(buildDiagnosticReport());
                    onNotify('Diagnóstico local copiado al portapapeles (no se envió a ningún servidor).');
                  } catch {
                    onNotify('No se pudo acceder al portapapeles.');
                  }
                }}
              >
                Copiar diagnóstico local
              </button>
            </div>
          </div>
          <pre
            className="mono"
            style={{
              background: '#061529',
              border: '1px solid var(--border-subtle)',
              borderRadius: 6,
              padding: 10,
              fontSize: 11,
              maxHeight: 320,
              overflow: 'auto',
              margin: 0,
              whiteSpace: 'pre-wrap',
            }}
          >
            {buildDiagnosticReport()}
          </pre>
        </div>
      )}

      {/* 10. ACERCA DE */}
      {tab === 'acerca' && (
        <div className="col" style={{ gap: 12 }}>
          <div
            className="panel"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              flexWrap: 'wrap',
              background:
                'linear-gradient(135deg, rgba(27, 117, 188, 0.22) 0%, rgba(6, 18, 36, 0.92) 70%)',
              borderColor: 'rgba(255, 209, 0, 0.35)',
            }}
          >
            <img
              src={appInfo?.customIconUrl || jaLogoOficial}
              alt="JA Proyecciones Lab"
              style={{
                width: 68,
                height: 68,
                borderRadius: 14,
                objectFit: 'contain',
                background: 'rgba(255,255,255,0.06)',
                border: '1.5px solid rgba(255, 209, 0, 0.45)',
                padding: 6,
                flexShrink: 0,
              }}
            />
            <div className="col" style={{ gap: 4, flex: 1, minWidth: 220 }}>
              <div className="row-wrap" style={{ gap: 8, alignItems: 'center' }}>
                <strong style={{ fontSize: 18, color: '#FFFFFF' }}>JA Proyecciones Lab</strong>
                <span className="badge badge-gold">v{appInfo?.version ?? '1.25.0'}</span>
                <span className="badge">
                  {appInfo?.platform === 'darwin' ? 'macOS' : 'Windows'} ·{' '}
                  {appInfo?.isPortable ? 'Portable' : 'Escritorio'}
                </span>
              </div>
              <div style={{ fontSize: 12.5, color: '#CBDFF5' }}>
                Consola profesional de proyección y multimedia para la cabina audiovisual de la iglesia.
              </div>
              <div style={{ fontSize: 12.5, marginTop: 2 }}>
                <span className="muted">Creado y desarrollado por: </span>
                <strong style={{ color: 'var(--accent-gold)' }}>Isaac Manuel Pérez Pavía</strong>
              </div>
            </div>
          </div>

          <div className="panel col" style={{ gap: 8 }}>
            <strong style={{ fontSize: 13.5, color: 'var(--accent-gold)' }}>
              ¿Por qué nació este proyecto?
            </strong>
            <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.6, color: 'var(--text-primary)' }}>
              <strong>JA Proyecciones Lab</strong> fue creado por{' '}
              <strong>Isaac Manuel Pérez Pavía</strong> bajo la necesidad real de que quienes están
              a cargo de la cabina audiovisual cuenten con una herramienta dedicada, práctica y
              confiable que les sirva y les sea de ayuda para proyectar todos los contenidos de la
              iglesia —cultos regulares, escuela sabática, sociedad de jóvenes, investiduras y
              programas especiales— con orden, estabilidad y sin complicaciones técnicas.
            </p>
          </div>

          <div className="panel col" style={{ gap: 8 }}>
            <strong style={{ fontSize: 13.5, color: '#7CC4FA' }}>
              ¿En qué consiste el sistema?
            </strong>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                gap: 8,
                fontSize: 12,
                lineHeight: 1.5,
              }}
            >
              <div style={{ background: '#07172E', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: 10 }}>
                <div style={{ fontWeight: 700, color: '#FFD100', marginBottom: 3 }}>
                  🖥 Multipantalla y fundido real
                </div>
                <div className="muted">
                  Vista Previa aislada y salida En Vivo independiente con transiciones de fundido suave A/B, continuidad de audio/video al cerrar y reabrir pantalla, Logo JA y Negro de emergencia (F10).
                </div>
              </div>
              <div style={{ background: '#07172E', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: 10 }}>
                <div style={{ fontWeight: 700, color: '#FFD100', marginBottom: 3 }}>
                  📖 Biblia offline inteligente
                </div>
                <div className="muted">
                  Compatible con archivos .fsb, .json y .csv, búsqueda por nombre completo y rangos (ej. Juan 3:15-18), cuadrícula lado a lado para pantallas 720p/1080p y editor visual en vivo.
                </div>
              </div>
              <div style={{ background: '#07172E', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: 10 }}>
                <div style={{ fontWeight: 700, color: '#FFD100', marginBottom: 3 }}>
                  🎬 Multimedia, Himnario y .AVI nativo
                </div>
                <div className="muted">
                  Himnario Adventista (613+), Cantos JA, soporte integrado para videos .mp4/.avi sin instalar códecs externos, fondos y logos animados en bucle, deduplicación por contenido y arrastre directo de archivos.
                </div>
              </div>
              <div style={{ background: '#07172E', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: 10 }}>
                <div style={{ fontWeight: 700, color: '#FFD100', marginBottom: 3 }}>
                  ▶ YouTube, Presentaciones y Ceremonias
                </div>
                <div className="muted">
                  Biblioteca visual de YouTube con control en vivo y modo Solo Audio, soporte offline de PowerPoint/PDF con mando a distancia, Programas de culto, Listas musicales, Clubes JA y modo Portable USB.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
        </div>
      </div>
    </div>
  );
};
