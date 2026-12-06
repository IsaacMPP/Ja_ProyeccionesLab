// =============================================================================
// JA PROYECCIONES LAB — Native Adobe / FreeShow-Style Splash Loading Window
// Opens immediately on launch (<100ms) with official JA logo, progress bar,
// and real-time startup phase updates (especially helpful when launching from USB!)
// =============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow } from 'electron';

export interface SplashController {
  window: BrowserWindow;
  setProgress: (percent: number, message: string) => void;
  closeSmoothly: () => void;
}

function loadSplashLogoDataUri(customIconPath?: string | null): string | null {
  const candidates: string[] = [];
  if (customIconPath && fs.existsSync(customIconPath)) candidates.push(customIconPath);
  candidates.push(
    path.join(app.getAppPath(), 'build', 'icon.png'),
    path.join(process.resourcesPath ?? '', 'icon.png'),
    path.join(app.getAppPath(), 'src', 'renderer', 'assets', 'ja-logo-oficial.png')
  );
  for (const p of candidates) {
    try {
      if (p && fs.existsSync(p)) {
        const ext = path.extname(p).toLowerCase();
        const mime =
          ext === '.jpg' || ext === '.jpeg'
            ? 'image/jpeg'
            : ext === '.webp'
            ? 'image/webp'
            : 'image/png';
        const b64 = fs.readFileSync(p).toString('base64');
        return `data:${mime};base64,${b64}`;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

function buildSplashHtml(opts: {
  version: string;
  isPortable: boolean;
  logoDataUri: string | null;
}): string {
  const logoBlock = opts.logoDataUri
    ? `<img src="${opts.logoDataUri}" alt="JA" class="logo-img" />`
    : `<div class="logo-fallback">JA</div>`;
  const portableBadge = opts.isPortable
    ? `<span class="badge-portable">PORTABLE</span>`
    : `<span class="badge-edition">ESCRITORIO</span>`;

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: transparent;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    user-select: none;
    -webkit-font-smoothing: antialiased;
  }
  .card {
    position: relative;
    width: 100%;
    height: 100%;
    border-radius: 16px;
    overflow: hidden;
    background:
      radial-gradient(circle at 86% 14%, rgba(255, 209, 0, 0.16) 0%, transparent 46%),
      radial-gradient(circle at 12% 88%, rgba(27, 117, 188, 0.34) 0%, transparent 55%),
      linear-gradient(145deg, #050F20 0%, #091E3C 54%, #06142A 100%);
    border: 1px solid rgba(56, 152, 232, 0.45);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.08);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 26px 30px 22px;
    color: #F8FAFC;
    opacity: 1;
    transition: opacity 260ms ease;
  }
  .card.closing { opacity: 0; }
  .top-stripe {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 4px;
    background: linear-gradient(90deg, #1B75BC 0%, #248CE0 52%, #FFD100 100%);
  }
  .bg-grid {
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(rgba(36, 140, 224, 0.06) 1px, transparent 1px),
      linear-gradient(90deg, rgba(36, 140, 224, 0.06) 1px, transparent 1px);
    background-size: 28px 28px;
    mask-image: radial-gradient(circle at 75% 35%, black 10%, transparent 72%);
    pointer-events: none;
  }
  .header-row {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .brand-kicker {
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #7CC4FA;
  }
  .badge-portable {
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.08em;
    padding: 3px 9px;
    border-radius: 99px;
    background: rgba(255, 209, 0, 0.16);
    border: 1px solid rgba(255, 209, 0, 0.55);
    color: #FFD100;
  }
  .badge-edition {
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.08em;
    padding: 3px 9px;
    border-radius: 99px;
    background: rgba(27, 117, 188, 0.24);
    border: 1px solid rgba(56, 152, 232, 0.5);
    color: #BAE6FD;
  }
  .hero {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 20px;
    margin: 6px 0;
  }
  .logo-box {
    width: 92px;
    height: 92px;
    border-radius: 18px;
    background: rgba(255, 255, 255, 0.06);
    border: 1.5px solid rgba(255, 209, 0, 0.45);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.4), 0 0 26px rgba(27, 117, 188, 0.25);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 8px;
    flex-shrink: 0;
    animation: pulseGlow 2.4s ease-in-out infinite;
  }
  .logo-img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: drop-shadow(0 3px 8px rgba(0, 0, 0, 0.45));
  }
  .logo-fallback {
    font-size: 36px;
    font-weight: 900;
    color: #FFD100;
  }
  @keyframes pulseGlow {
    0%, 100% { box-shadow: 0 10px 28px rgba(0, 0, 0, 0.4), 0 0 18px rgba(27, 117, 188, 0.22); }
    50% { box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45), 0 0 30px rgba(255, 209, 0, 0.3); }
  }
  .hero-text {
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
  }
  .app-title {
    font-size: 27px;
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1.1;
    color: #FFFFFF;
  }
  .app-title span {
    color: #FFD100;
  }
  .app-desc {
    font-size: 13px;
    color: #B9D0EA;
    font-weight: 500;
  }
  .app-meta {
    font-size: 11px;
    color: #7D9EC2;
    margin-top: 2px;
  }
  .footer {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .status-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11.5px;
    color: #CBDFF5;
  }
  .status-msg {
    display: flex;
    align-items: center;
    gap: 7px;
    font-weight: 600;
  }
  .spinner {
    width: 12px;
    height: 12px;
    border-radius: 99px;
    border: 2px solid rgba(255, 209, 0, 0.25);
    border-top-color: #FFD100;
    animation: spin 0.75s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  .pct {
    font-family: 'Cascadia Code', Consolas, monospace;
    font-weight: 700;
    color: #FFD100;
    font-size: 11.5px;
  }
  .track {
    width: 100%;
    height: 6px;
    border-radius: 99px;
    background: rgba(255, 255, 255, 0.1);
    overflow: hidden;
  }
  .fill {
    height: 100%;
    width: 14%;
    border-radius: 99px;
    background: linear-gradient(90deg, #1B75BC 0%, #248CE0 55%, #FFD100 100%);
    transition: width 240ms cubic-bezier(0.22, 1, 0.36, 1);
    box-shadow: 0 0 12px rgba(255, 209, 0, 0.4);
  }
</style>
</head>
<body>
  <div class="card" id="card">
    <div class="top-stripe"></div>
    <div class="bg-grid"></div>

    <div class="header-row">
      <span class="brand-kicker">Ministerio Juvenil Adventista · UMSE</span>
      ${portableBadge}
    </div>

    <div class="hero">
      <div class="logo-box">${logoBlock}</div>
      <div class="hero-text">
        <div class="app-title">JA Proyecciones <span>Lab</span></div>
        <div class="app-desc">Consola Profesional de Proyección y Multimedia</div>
        <div class="app-meta">Versión ${opts.version} · Multipantalla · Biblia Offline · Himnario</div>
      </div>
    </div>

    <div class="footer">
      <div class="status-row">
        <span class="status-msg"><span class="spinner"></span><span id="msg">Iniciando consola de proyección...</span></span>
        <span class="pct" id="pct">12%</span>
      </div>
      <div class="track"><div class="fill" id="fill"></div></div>
    </div>
  </div>
  <script>
    window.__setSplash = function(pct, msg) {
      var clamped = Math.max(5, Math.min(100, pct));
      var fill = document.getElementById('fill');
      var pctEl = document.getElementById('pct');
      var msgEl = document.getElementById('msg');
      if (fill) fill.style.width = clamped + '%';
      if (pctEl) pctEl.textContent = Math.round(clamped) + '%';
      if (msgEl && msg) msgEl.textContent = msg;
    };
    window.__fadeSplash = function() {
      var card = document.getElementById('card');
      if (card) card.classList.add('closing');
    };
  </script>
</body>
</html>`;
}

export function createSplashWindow(opts: {
  version: string;
  isPortable: boolean;
  iconPath?: string | null;
}): SplashController {
  const win = new BrowserWindow({
    width: 540,
    height: 300,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    center: true,
    show: false,
    icon: opts.iconPath ?? undefined,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const html = buildSplashHtml({
    version: opts.version,
    isPortable: opts.isPortable,
    logoDataUri: loadSplashLogoDataUri(opts.iconPath),
  });

  void win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) win.show();
  });

  const setProgress = (percent: number, message: string) => {
    if (win.isDestroyed()) return;
    const safeMsg = JSON.stringify(message);
    void win.webContents
      .executeJavaScript(`window.__setSplash && window.__setSplash(${Number(percent)}, ${safeMsg});`)
      .catch(() => {});
  };

  let closed = false;
  const closeSmoothly = () => {
    if (closed || win.isDestroyed()) return;
    closed = true;
    void win.webContents
      .executeJavaScript(`window.__fadeSplash && window.__fadeSplash();`)
      .catch(() => {});
    setTimeout(() => {
      if (!win.isDestroyed()) win.close();
    }, 240);
  };

  return { window: win, setProgress, closeSmoothly };
}
