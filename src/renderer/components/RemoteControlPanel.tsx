// =============================================================================
// JA PROYECCIONES LAB — Reusable Local Wi-Fi Web Remote Control Panel
// Used inside BOTH the TopBar quick QR modal AND ConfiguracionView -> Control Remoto.
// =============================================================================

import React, { useEffect, useState } from 'react';
import type { RemoteControlStatus } from '../../shared/types';

interface Props {
  compact?: boolean;
  onNotify?: (msg: string) => void;
  onClose?: () => void;
}

export const RemoteControlPanel: React.FC<Props> = ({ compact = false, onNotify, onClose }) => {
  const [status, setStatus] = useState<RemoteControlStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [pinDraft, setPinDraft] = useState('');
  const [portDraft, setPortDraft] = useState('43120');

  useEffect(() => {
    let mounted = true;
    void window.jaProyecciones.getRemoteControlStatus().then((st) => {
      if (!mounted) return;
      setStatus(st);
      setPinDraft(st.pin);
      setPortDraft(String(st.port));
    });
    const unsub = window.jaProyecciones.onRemoteControlStatusChanged((st) => {
      setStatus(st);
      setPinDraft(st.pin);
      setPortDraft(String(st.port));
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const updateConfig = async (
    patch: Parameters<typeof window.jaProyecciones.updateRemoteControlConfig>[0],
    successMsg?: string
  ) => {
    setBusy(true);
    try {
      const next = await window.jaProyecciones.updateRemoteControlConfig(patch);
      setStatus(next);
      setPinDraft(next.pin);
      setPortDraft(String(next.port));
      if (next.lastError) {
        onNotify?.(next.lastError);
      } else if (successMsg) {
        onNotify?.(successMsg);
      }
    } finally {
      setBusy(false);
    }
  };

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      onNotify?.(`Dirección copiada: ${url}`);
    } catch {
      onNotify?.(`Dirección local: ${url}`);
    }
  };

  if (!status) {
    return (
      <div className="panel" style={{ padding: 16, textAlign: 'center', fontSize: 12.5 }}>
        Cargando estado del Control Remoto...
      </div>
    );
  }

  return (
    <div className="col" style={{ gap: 12 }}>
      {/* Header / Power Toggle */}
      <div
        className="panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          borderColor: status.running ? 'rgba(16, 185, 129, 0.55)' : undefined,
        }}
      >
        <div className="col" style={{ gap: 3, minWidth: 0, flex: 1 }}>
          <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 14 }}>📱 Control Remoto Web (Wi-Fi Local)</strong>
            <span className={`badge ${status.running ? 'badge-live' : ''}`}>
              {status.running
                ? `● Activo · ${status.connectedClients} conectado${status.connectedClients === 1 ? '' : 's'}`
                : 'Apagado'}
            </span>
          </div>
          <span className="muted" style={{ fontSize: 12 }}>
            Controla la cabina o pasa diapositivas desde iPad, tablet o celular en el Wi-Fi local (sin internet ni instalar app).
          </span>
        </div>

        <div className="row" style={{ gap: 6, flexShrink: 0 }}>
          <button
            className={`btn btn-sm ${status.running ? 'btn-danger' : 'btn-primary'}`}
            disabled={busy}
            onClick={() =>
              void updateConfig(
                { enabled: !status.running },
                status.running
                  ? 'Control Remoto Web detenido.'
                  : 'Control Remoto Web iniciado en la red Wi-Fi local.'
              )
            }
          >
            {status.running ? '⏹ Desactivar' : '▶ Activar'}
          </button>
          {onClose && (
            <button className="btn btn-sm" onClick={onClose} title="Cerrar ventana">
              ✕
            </button>
          )}
        </div>
      </div>

      {status.lastError && (
        <div
          className="panel"
          style={{
            borderColor: 'var(--accent-danger)',
            background: 'rgba(239, 68, 68, 0.12)',
            color: '#FECACA',
            fontSize: 12.5,
          }}
        >
          ⚠ {status.lastError}
        </div>
      )}

      {/* Main QR + Connection Info */}
      {status.running && status.primaryUrl && (
        <div
          className="panel"
          style={{
            display: 'grid',
            gridTemplateColumns: compact ? '176px minmax(0, 1fr)' : '196px minmax(0, 1fr)',
            gap: 16,
            alignItems: 'center',
          }}
        >
          {/* Crisp offline SVG QR rendered as contained <img> so it NEVER overflows */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 12,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid #FFD100',
              width: compact ? 176 : 196,
              overflow: 'hidden',
              boxSizing: 'border-box',
              flexShrink: 0,
            }}
          >
            {status.qrSvg ? (
              <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(status.qrSvg)}`}
                alt="Código QR para Control Remoto Wi-Fi"
                draggable={false}
                style={{
                  width: compact ? 148 : 168,
                  height: compact ? 148 : 168,
                  display: 'block',
                  objectFit: 'contain',
                }}
              />
            ) : (
              <div style={{ color: '#061224', fontSize: 11, padding: 12 }}>QR no disponible</div>
            )}
            <span
              style={{
                color: '#061224',
                fontSize: 10.5,
                fontWeight: 800,
                marginTop: 6,
                textAlign: 'center',
                lineHeight: 1.2,
              }}
            >
              Escanea con iPad o celular
            </span>
          </div>

          <div className="col" style={{ gap: 10, minWidth: 0 }}>
            <div className="col" style={{ gap: 5 }}>
              <span className="muted" style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.04em' }}>
                DIRECCIÓN EN RED LOCAL (WI-FI)
              </span>
              <div
                className="mono"
                style={{
                  fontSize: 14.5,
                  fontWeight: 800,
                  color: '#FFD100',
                  background: '#061224',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 8,
                  padding: '8px 11px',
                  wordBreak: 'break-all',
                }}
              >
                {status.primaryUrl}
              </div>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
                <button
                  className="btn btn-xs"
                  style={{
                    background: '#FFD100',
                    color: '#061224',
                    borderColor: '#FFE052',
                    fontWeight: 800,
                  }}
                  onClick={() => void copyUrl(status.primaryUrl!)}
                >
                  📋 Copiar enlace
                </button>
                <button
                  className="btn btn-xs"
                  onClick={() => void window.jaProyecciones.openRemoteControlInBrowser()}
                  title="Abre el control remoto en el navegador de esta misma computadora para probarlo"
                >
                  🌐 Probar en navegador
                </button>
              </div>
              {status.urls.length > 1 && (
                <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>
                  IP alternativa:{' '}
                  {status.urls.slice(1).map((u) => (
                    <span key={u} className="mono" style={{ marginRight: 8 }}>
                      {u}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="row" style={{ gap: 6, flexWrap: 'wrap', fontSize: 11.5 }}>
              <span className="badge" style={{ background: 'rgba(27, 117, 188, 0.25)', color: '#E0F2FE' }}>
                🎛 Modo Cabina (Operador)
              </span>
              <span className="badge" style={{ background: 'rgba(255, 209, 0, 0.16)', color: '#FFD100' }}>
                🎤 Modo Predicador
              </span>
            </div>

            {status.pinEnabled && (
              <div
                className="row"
                style={{
                  gap: 8,
                  alignItems: 'center',
                  background: 'rgba(255, 209, 0, 0.08)',
                  border: '1px solid rgba(255, 209, 0, 0.35)',
                  borderRadius: 8,
                  padding: '7px 11px',
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 700 }}>🔑 PIN de acceso:</span>
                <span className="mono" style={{ fontSize: 17, fontWeight: 900, color: '#FFD100', letterSpacing: 3 }}>
                  {status.pin}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Security & Port Settings */}
      <div className="panel col" style={{ gap: 10 }}>
        <strong style={{ fontSize: 13 }}>Seguridad y red local</strong>

        <div className="row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <label className="row" style={{ gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={status.pinEnabled}
              disabled={busy}
              onChange={(e) =>
                void updateConfig(
                  { pinEnabled: e.target.checked },
                  e.target.checked
                    ? 'PIN de seguridad activado para el Control Remoto.'
                    : 'PIN desactivado (acceso directo en Wi-Fi privado).'
                )
              }
            />
            Solicitar PIN de 4 dígitos al conectar
          </label>

          {status.pinEnabled && (
            <div className="row" style={{ gap: 6, alignItems: 'center' }}>
              <input
                className="input mono"
                style={{ width: 92, textAlign: 'center', fontWeight: 700, letterSpacing: 2 }}
                maxLength={6}
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="2026"
                aria-label="PIN de acceso remoto"
              />
              <button
                className="btn btn-xs"
                style={{
                  background: '#1B75BC',
                  color: '#FFFFFF',
                  borderColor: '#3B9AE8',
                  fontWeight: 700,
                }}
                disabled={busy || pinDraft.length < 4 || pinDraft === status.pin}
                onClick={() =>
                  void updateConfig({ pin: pinDraft }, `PIN actualizado a ${pinDraft}.`)
                }
              >
                Guardar PIN
              </button>
              <button
                className="btn btn-xs"
                disabled={busy}
                onClick={() =>
                  void updateConfig({ regeneratePin: true }, 'Nuevo PIN aleatorio generado.')
                }
                title="Generar un PIN aleatorio de 4 dígitos"
              >
                🎲 Nuevo
              </button>
            </div>
          )}
        </div>

        {!compact && (
          <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="muted" style={{ fontSize: 12 }}>
              Puerto TCP local:
            </span>
            <input
              className="input mono"
              style={{ width: 90 }}
              value={portDraft}
              onChange={(e) => setPortDraft(e.target.value.replace(/\D/g, '').slice(0, 5))}
              aria-label="Puerto del servidor remoto"
            />
            <button
              className="btn btn-xs"
              disabled={busy || Number(portDraft) < 1024 || Number(portDraft) > 65535 || Number(portDraft) === status.port}
              onClick={() =>
                void updateConfig(
                  { port: Number(portDraft) },
                  `Puerto actualizado a ${portDraft}.`
                )
              }
            >
              Aplicar puerto
            </button>
            <span className="muted" style={{ fontSize: 11.5 }}>
              (Predeterminado: 43120 · rango 1024–65535)
            </span>
          </div>
        )}
      </div>

      {/* Connected Devices */}
      {status.running && (
        <div className="panel col" style={{ gap: 6 }}>
          <strong style={{ fontSize: 12.5 }}>
            Dispositivos conectados ({status.connectedClients})
          </strong>
          {status.clients.length === 0 ? (
            <span className="muted" style={{ fontSize: 12 }}>
              Ningún iPad o celular conectado todavía. Escanea el código QR desde un dispositivo en el mismo Wi-Fi.
            </span>
          ) : (
            <div className="col" style={{ gap: 5 }}>
              {status.clients.map((c) => (
                <div
                  key={c.id}
                  className="between"
                  style={{
                    background: '#07172E',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 8,
                    padding: '6px 10px',
                    fontSize: 12,
                  }}
                >
                  <span>
                    {c.mode === 'preacher' ? '🎤' : '🎛'} <strong>{c.deviceLabel}</strong>
                  </span>
                  <span className="badge">
                    {c.mode === 'preacher' ? 'Predicador' : 'Operador'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Quick Tips */}
      <div className="muted" style={{ fontSize: 11.5, lineHeight: 1.5 }}>
        <strong>Consejos para iglesia:</strong> 1) Conecta la PC y el iPad/celular al <strong>mismo Wi-Fi</strong> (no requiere internet). 2) Si Windows muestra un aviso de Firewall la primera vez, acepta permitir en <strong>Redes privadas</strong>. 3) En iPad/iPhone Safari puedes tocar <em>Compartir → Agregar a pantalla de inicio</em> para abrirlo como app de pantalla completa.
      </div>
    </div>
  );
};
