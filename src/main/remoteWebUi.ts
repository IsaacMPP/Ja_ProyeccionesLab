// =============================================================================
// JA PROYECCIONES LAB — Responsive Touch PWA for iPad / Tablet / Mobile
// Adapts seamlessly to Phone Portrait, Phone Landscape, Tablet Portrait & iPad Landscape.
// Mirrors desktop organization: Programa, Biblia (Lectura/Cuadrícula), Himnario/Cantos
// (Cuadrícula/Lista + paginación), Medios (Videos/Imágenes/Audio/Fondos/YouTube),
// Honores y Clubes (Honores/Aventureros/Conquistadores/GM/JA/Plantillas) & Diapositivas.
// =============================================================================

export function renderRemoteWebAppHtml(appVersion: string): string {
  const safeVersion = String(appVersion || '1.29.0').replace(/[<>&"']/g, '');
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="JA Remoto" />
  <meta name="theme-color" content="#061224" />
  <link rel="manifest" href="/manifest.json" />
  <link rel="apple-touch-icon" href="/icon.png" />
  <title>JA Proyecciones Lab — Control Remoto</title>
  <style>
    :root {
      --bg: #061224;
      --bg-panel: #091830;
      --bg-card: #0e2242;
      --bg-card-2: #132d56;
      --border: rgba(148, 179, 226, 0.22);
      --border-hi: rgba(255, 209, 0, 0.55);
      --text: #f3f7ff;
      --muted: #9db4d8;
      --gold: #ffd100;
      --blue: #1b75bc;
      --blue-hi: #2e98eb;
      --live: #10b981;
      --warn: #f59e0b;
      --danger: #ef4444;
      --safe-top: env(safe-area-inset-top, 0px);
      --safe-bottom: env(safe-area-inset-bottom, 0px);
      --safe-left: env(safe-area-inset-left, 0px);
      --safe-right: env(safe-area-inset-right, 0px);
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    html, body {
      margin: 0; padding: 0; width: 100%; height: 100%;
      background: var(--bg); color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      overflow: hidden; touch-action: manipulation;
    }
    button, input, select { font-family: inherit; color: inherit; }
    .hidden { display: none !important; }

    /* Buttons */
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 5px;
      border: 1px solid var(--border); background: var(--bg-card-2); color: var(--text);
      border-radius: 11px; padding: 9px 12px; font-size: 13.5px; font-weight: 700;
      min-height: 42px; cursor: pointer; user-select: none;
      transition: transform .08s ease, background .15s ease, border-color .15s ease;
    }
    .btn:active { transform: scale(0.97); }
    .btn:disabled { opacity: 0.42; cursor: not-allowed; }
    .btn-primary { background: linear-gradient(135deg, #2185d5, #155c99); border-color: #4aa9f2; color: #fff; }
    .btn-gold { background: linear-gradient(135deg, #ffd100, #e6b800); border-color: #ffe052; color: #061224; }
    .btn-live { background: linear-gradient(135deg, #10b981, #059669); border-color: #34d399; color: #042117; }
    .btn-warn { background: rgba(245, 158, 11, 0.24); border-color: var(--warn); color: #fde68a; }
    .btn-danger { background: rgba(239, 68, 68, 0.24); border-color: var(--danger); color: #fecaca; }
    .btn-active { background: rgba(46, 152, 235, 0.30); border-color: var(--blue-hi); color: #e0f2fe; }
    .btn-sm { min-height: 34px; padding: 5px 9px; font-size: 12px; border-radius: 9px; }
    .btn-xs { min-height: 30px; padding: 4px 8px; font-size: 11.5px; border-radius: 8px; }

    /* =====================================================================
       1) LOGIN VIEW (Portrait & Landscape Adaptive)
       ===================================================================== */
    #loginView {
      height: 100%; overflow-y: auto; display: flex; align-items: center; justify-content: center;
      padding: calc(16px + var(--safe-top)) calc(14px + var(--safe-right)) calc(18px + var(--safe-bottom)) calc(14px + var(--safe-left));
      background: radial-gradient(circle at 50% 0%, #102a54 0%, #061224 68%);
    }
    .login-card {
      width: 100%; max-width: 460px; background: rgba(13, 31, 60, 0.96);
      border: 1px solid rgba(255, 209, 0, 0.38); border-radius: 20px; padding: 20px 18px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
    }
    @media (orientation: landscape) and (max-height: 520px) {
      .login-card { max-width: 720px; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: center; padding: 14px 16px; }
      .key-btn { min-height: 40px !important; font-size: 17px !important; }
    }
    .brand-head { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
    .brand-head img { width: 44px; height: 44px; border-radius: 11px; object-fit: contain; background: #091933; padding: 4px; border: 1px solid rgba(255,209,0,.45); }
    .brand-title { font-size: 17px; font-weight: 800; line-height: 1.15; }
    .brand-sub { font-size: 12px; color: var(--gold); font-weight: 600; margin-top: 2px; }
    .mode-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px; }
    .mode-card {
      text-align: left; padding: 11px; border-radius: 13px; border: 2px solid var(--border);
      background: #0a1830; cursor: pointer;
    }
    .mode-card.selected { border-color: var(--gold); background: rgba(255, 209, 0, 0.12); }
    .mode-card .m-ico { font-size: 20px; margin-bottom: 3px; }
    .mode-card .m-name { font-size: 13.5px; font-weight: 800; }
    .mode-card .m-desc { font-size: 11px; color: var(--muted); margin-top: 2px; line-height: 1.3; }
    .pin-display { display: flex; justify-content: center; gap: 10px; margin: 10px 0 12px; }
    .pin-dot {
      width: 42px; height: 46px; border-radius: 11px; border: 1.5px solid var(--border);
      background: #071326; display: flex; align-items: center; justify-content: center;
      font-size: 22px; font-weight: 800; color: var(--gold);
    }
    .pin-dot.filled { border-color: var(--gold); background: rgba(255, 209, 0, 0.11); }
    .keypad { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin-bottom: 10px; }
    .key-btn { min-height: 48px; font-size: 19px; font-weight: 800; border-radius: 12px; }
    .err-msg { color: #fca5a5; font-size: 12.5px; text-align: center; min-height: 18px; margin-bottom: 8px; font-weight: 600; }

    /* =====================================================================
       2) COMMON SHELL + TOPBAR
       ===================================================================== */
    .shell {
      height: 100%; display: flex; flex-direction: column; overflow: hidden;
      padding-top: var(--safe-top); padding-left: var(--safe-left); padding-right: var(--safe-right);
    }
    .topbar {
      flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding: 7px 12px; background: var(--bg-panel); border-bottom: 1px solid var(--border);
    }
    .conn-pill {
      display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px;
      font-size: 11.5px; font-weight: 700; background: rgba(16,185,129,.16); color: #6ee7b7; border: 1px solid rgba(16,185,129,.42);
      white-space: nowrap;
    }
    .conn-pill.offline { background: rgba(239,68,68,.18); color: #fca5a5; border-color: rgba(239,68,68,.45); }
    .dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
    .lock-banner {
      flex-shrink: 0; padding: 5px 10px; background: rgba(239, 68, 68, 0.22);
      border-bottom: 1px solid rgba(239, 68, 68, 0.55); color: #fecaca; font-size: 12px; font-weight: 700; text-align: center;
    }

    /* =====================================================================
       3) PREACHER MODE (Portrait + Landscape)
       ===================================================================== */
    .preacher-body {
      flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px;
      padding: 12px 14px calc(14px + var(--safe-bottom)); overflow-y: auto;
      max-width: 1040px; width: 100%; margin: 0 auto;
    }
    .stage-card {
      background: var(--bg-card); border: 1.5px solid rgba(16, 185, 129, 0.58); border-radius: 16px;
      padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; flex-shrink: 0;
    }
    .stage-card.is-black { border-color: var(--danger); }
    .stage-card.is-frozen { border-color: var(--gold); }
    .stage-label { font-size: 11.5px; font-weight: 800; letter-spacing: .06em; color: var(--live); text-transform: uppercase; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .stage-title { font-size: clamp(18px, 3.6vw, 28px); font-weight: 800; line-height: 1.2; }
    .stage-text {
      font-size: clamp(15px, 2.5vw, 21px); line-height: 1.5; color: #e2eeff;
      background: rgba(6, 18, 36, 0.58); padding: 11px 14px; border-radius: 12px;
      max-height: 32vh; overflow-y: auto;
    }
    .next-card {
      background: rgba(13, 31, 60, 0.72); border: 1px solid var(--border); border-radius: 12px;
      padding: 9px 13px; font-size: 13px; color: var(--muted);
    }
    .next-card strong { color: var(--gold); }
    .preacher-controls {
      margin-top: auto; display: grid; grid-template-columns: 1fr 1.35fr; gap: 12px;
    }
    .giant-btn {
      min-height: clamp(72px, 15vh, 124px); font-size: clamp(17px, 3.2vw, 24px);
      border-radius: 16px; font-weight: 900; letter-spacing: .02em;
    }
    @media (orientation: landscape) and (max-height: 540px) {
      .preacher-body { display: grid; grid-template-columns: 1.35fr 1fr; grid-template-rows: 1fr auto; gap: 10px; align-items: stretch; }
      .stage-card { grid-row: 1 / 2; overflow-y: auto; }
      .preacher-right-col { display: flex; flex-direction: column; gap: 8px; justify-content: space-between; }
      .preacher-controls { margin-top: 0; grid-template-columns: 1fr 1fr; }
      .giant-btn { min-height: 76px; font-size: 16px; }
    }

    /* =====================================================================
       4) OPERATOR MODE — ADAPTIVE SPLIT WORKSPACE
       - Mobile Portrait (< 780px portrait): Top collapsible controls + Bottom Tabbar
       - Tablet / iPad / Phone Landscape: Fixed Left Control Dock + Wide Right Workspace
       ===================================================================== */
    .op-workspace {
      flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden;
    }
    .op-dock {
      flex-shrink: 0; background: #08152b; border-bottom: 1px solid var(--border);
      display: flex; flex-direction: column;
    }
    .op-dock-inner { display: flex; flex-direction: column; }
    .op-dock.collapsed .op-dock-collapsible { display: none; }

    .op-main {
      flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; overflow: hidden;
    }
    .op-top-tabs {
      display: none; flex-shrink: 0; gap: 6px; padding: 8px 12px;
      background: var(--bg-panel); border-bottom: 1px solid var(--border);
      overflow-x: auto; scrollbar-width: none;
    }
    .op-top-tabs::-webkit-scrollbar { display: none; }
    .op-top-tab {
      display: inline-flex; align-items: center; gap: 6px; padding: 8px 13px; border-radius: 10px;
      border: 1px solid var(--border); background: #0c1f3d; color: var(--muted);
      font-size: 13px; font-weight: 700; cursor: pointer; white-space: nowrap; flex-shrink: 0;
    }
    .op-top-tab.active {
      background: rgba(255, 209, 0, 0.16); border-color: var(--gold); color: var(--gold);
    }

    .op-status-strip {
      display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 7px 10px;
    }
    .mini-mon {
      background: var(--bg-card); border-radius: 10px; padding: 6px 9px;
      border: 1px solid var(--border); min-width: 0;
    }
    .mini-mon.live { border-color: rgba(16, 185, 129, 0.65); }
    .mini-mon.prev { border-color: rgba(255, 209, 0, 0.48); }
    .mini-mon-k { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); display: flex; justify-content: space-between; gap: 4px; }
    .mini-mon-v { font-size: 12.5px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }

    .freeze-banner {
      display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap;
      padding: 6px 10px; background: rgba(245, 158, 11, 0.2); border-top: 1px solid rgba(250, 204, 21, 0.5);
      font-size: 11.5px; font-weight: 700; color: #fde68a;
    }
    .switcher-bar {
      display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px;
      padding: 6px 10px 8px;
    }
    .sw-btn { min-height: 38px; padding: 5px 4px; font-size: 11.5px; border-radius: 9px; white-space: nowrap; }
    .sw-project { grid-column: span 2; }

    .transport-bar {
      display: flex; align-items: center; gap: 5px; flex-wrap: wrap;
      padding: 6px 10px; background: #071326; border-top: 1px solid var(--border);
    }
    .time-txt { font-family: ui-monospace, monospace; font-size: 11px; color: var(--muted); white-space: nowrap; }
    .slider { flex: 1; min-width: 70px; accent-color: var(--gold); }
    .solo-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      padding: 5px 10px; background: rgba(27, 117, 188, 0.2); border-top: 1px solid rgba(46, 152, 235, 0.45);
      font-size: 11.5px;
    }

    .mobile-dock-toggle { display: inline-flex; }

    /* Bottom tabbar (mobile portrait) */
    .tabbar {
      flex-shrink: 0; display: grid; grid-template-columns: repeat(6, 1fr); gap: 2px;
      padding: 5px 4px calc(5px + var(--safe-bottom)); background: var(--bg-panel); border-top: 1px solid var(--border);
    }
    .tab-btn {
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
      border: 1px solid transparent; background: transparent; color: var(--muted);
      border-radius: 9px; padding: 5px 1px; font-size: 10px; font-weight: 700; cursor: pointer;
    }
    .tab-btn .ti { font-size: 17px; line-height: 1; }
    .tab-btn.active { background: rgba(255, 209, 0, 0.14); border-color: rgba(255, 209, 0, 0.48); color: var(--gold); }

    /* DESKTOP / IPAD / TABLET / PHONE LANDSCAPE 2-COLUMN SPLIT! */
    @media (min-width: 780px), (orientation: landscape) and (min-width: 580px) {
      .op-workspace { flex-direction: row; }
      .op-dock {
        width: clamp(246px, 31vw, 336px); border-bottom: none; border-right: 1px solid var(--border);
        overflow-y: auto; -webkit-overflow-scrolling: touch; padding-bottom: calc(10px + var(--safe-bottom));
      }
      .op-dock.collapsed .op-dock-collapsible { display: flex; }
      .mobile-dock-toggle { display: none !important; }
      .op-status-strip { grid-template-columns: 1fr; padding: 10px 10px 6px; }
      .switcher-bar { grid-template-columns: repeat(2, 1fr); gap: 6px; padding: 6px 10px 10px; }
      .sw-project { grid-column: span 2; min-height: 44px; font-size: 13.5px; }
      .op-top-tabs { display: flex; }
      .tabbar { display: none; }
    }

    /* =====================================================================
       5) LIBRARY CONTENT, PILLS, GRID CARDS & BIBLE VIEWS
       ===================================================================== */
    .op-content {
      flex: 1; min-height: 0; overflow-y: auto; padding: 10px 12px calc(18px + var(--safe-bottom));
      -webkit-overflow-scrolling: touch;
    }
    .sticky-toolbar {
      position: sticky; top: 0; z-index: 6; background: var(--bg);
      padding-bottom: 8px; margin-bottom: 6px; border-bottom: 1px solid rgba(148,179,226,0.12);
      display: flex; flex-direction: column; gap: 7px;
    }
    .search-row { display: flex; gap: 6px; align-items: center; }
    .input {
      flex: 1; min-width: 0; background: #0b1c36; border: 1px solid var(--border); color: var(--text);
      border-radius: 10px; padding: 9px 11px; font-size: 14px; outline: none;
    }
    .input:focus { border-color: var(--gold); }
    .select {
      background: #0b1c36; border: 1px solid var(--border); color: var(--text);
      border-radius: 10px; padding: 7px 9px; font-size: 13px; min-height: 38px;
    }
    .pill-row {
      display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; padding-bottom: 2px;
    }
    .pill-row::-webkit-scrollbar { display: none; }
    .pill {
      display: inline-flex; align-items: center; gap: 5px; padding: 6px 11px; border-radius: 999px;
      border: 1px solid var(--border); background: #0c1f3d; color: var(--muted);
      font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap; flex-shrink: 0;
    }
    .pill.active { background: rgba(255, 209, 0, 0.16); border-color: var(--gold); color: var(--gold); }
    .pill-count { opacity: 0.78; font-size: 11px; }

    .view-toggle { display: inline-flex; border: 1px solid var(--border); border-radius: 10px; overflow: hidden; flex-shrink: 0; }
    .view-toggle button {
      border: none; background: #0b1c36; color: var(--muted); padding: 7px 10px; font-size: 13px; font-weight: 700; cursor: pointer; min-height: 38px;
    }
    .view-toggle button.active { background: var(--gold); color: #061224; }

    /* Responsive Media / Hymnal / Honors GRID */
    .cards-grid {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px;
    }
    @media (min-width: 560px) { .cards-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (min-width: 1020px) { .cards-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    @media (min-width: 1360px) { .cards-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); } }

    .grid-card {
      background: var(--bg-card); border: 1px solid var(--border); border-radius: 12px;
      overflow: hidden; display: flex; flex-direction: column;
    }
    .card-thumb {
      position: relative; width: 100%; aspect-ratio: 16 / 9; background: #071429;
      display: flex; align-items: center; justify-content: center; overflow: hidden; cursor: pointer;
    }
    .card-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .card-thumb.hymn-bg { background: linear-gradient(135deg, #102a52 0%, #09172e 65%, #1a2d4c 100%); }
    .card-thumb.video-bg { background: linear-gradient(135deg, #132c54 0%, #0a1830 100%); }
    .card-thumb.audio-bg { background: linear-gradient(135deg, #1f1b47 0%, #0b1630 100%); }
    .card-big-num { font-size: 28px; font-weight: 900; color: var(--gold); letter-spacing: .04em; text-shadow: 0 2px 10px rgba(0,0,0,.5); }
    .card-big-ico { font-size: 28px; opacity: 0.9; }
    .card-badge {
      position: absolute; top: 5px; left: 6px; padding: 2px 6px; border-radius: 6px;
      background: rgba(6, 18, 36, 0.85); border: 1px solid rgba(255,209,0,.45);
      color: var(--gold); font-size: 10px; font-weight: 800; text-transform: uppercase;
    }
    .card-body { padding: 8px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
    .card-title {
      font-size: 12.5px; font-weight: 700; line-height: 1.25;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    .card-acts { margin-top: auto; display: flex; gap: 5px; }
    .card-acts .btn { flex: 1; min-height: 32px; padding: 4px 6px; font-size: 11.5px; }

    /* Compact List Item */
    .list-item {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding: 9px 11px; margin-bottom: 7px; border-radius: 11px;
      background: var(--bg-card); border: 1px solid var(--border);
    }
    .list-item.is-live { border-color: var(--live); background: rgba(16, 185, 129, 0.12); }
    .list-thumb {
      width: 56px; height: 34px; border-radius: 7px; object-fit: cover; flex-shrink: 0;
      background: #071429; border: 1px solid var(--border);
    }
    .item-main { min-width: 0; flex: 1; }
    .item-title { font-size: 13.5px; font-weight: 700; line-height: 1.25; word-break: break-word; }
    .item-sub { font-size: 11.5px; color: var(--muted); margin-top: 2px; line-height: 1.3; }
    .item-acts { display: flex; gap: 5px; flex-shrink: 0; }
    .section-hdr { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: .06em; color: var(--gold); margin: 10px 0 6px; }

    /* Bible Reading & Quick Matrix Grid */
    .verse-card {
      background: var(--bg-card); border: 1px solid var(--border); border-radius: 13px;
      padding: 11px 13px; margin-bottom: 8px; display: flex; flex-direction: column; gap: 7px;
      cursor: pointer; transition: border-color .12s;
    }
    .verse-card:active { border-color: var(--gold); }
    .verse-card.is-live { border-color: var(--live); background: rgba(16, 185, 129, 0.13); }
    .verse-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .verse-ref {
      display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px;
      background: rgba(255, 209, 0, 0.15); border: 1px solid rgba(255, 209, 0, 0.45);
      color: var(--gold); font-size: 12px; font-weight: 800;
    }
    .verse-body { font-size: 15px; line-height: 1.52; color: #f0f6ff; }

    .bible-num-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); gap: 6px; margin-bottom: 12px;
    }
    .num-cell {
      min-height: 40px; border-radius: 9px; border: 1px solid var(--border);
      background: var(--bg-card); color: var(--text); font-size: 13.5px; font-weight: 800;
      cursor: pointer; display: flex; align-items: center; justify-content: center;
    }
    .num-cell.active { background: var(--gold); color: #061224; border-color: #ffe052; }
    .books-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(105px, 1fr)); gap: 5px; margin-bottom: 12px;
    }
    .book-cell {
      padding: 7px 8px; border-radius: 8px; border: 1px solid var(--border);
      background: var(--bg-card); color: var(--text); font-size: 12px; font-weight: 700;
      text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer;
    }
    .book-cell.active { background: var(--blue); border-color: #60b5f7; color: #fff; }

    .pager {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding: 8px 0 4px; font-size: 12.5px; font-weight: 700; color: var(--muted);
    }

    /* Live Frame Modal & Toast */
    .modal-bg {
      position: fixed; inset: 0; z-index: 90; background: rgba(3, 9, 20, 0.86);
      display: flex; align-items: center; justify-content: center; padding: 14px;
    }
    .modal-box {
      width: 100%; max-width: 720px; background: var(--bg-card); border: 1px solid var(--gold);
      border-radius: 16px; padding: 12px; display: flex; flex-direction: column; gap: 10px;
    }
    .modal-box img { width: 100%; aspect-ratio: 16/9; object-fit: contain; background: #000; border-radius: 10px; }

    #toast {
      position: fixed; left: 50%; bottom: calc(70px + var(--safe-bottom)); transform: translateX(-50%);
      z-index: 100; background: #0f2648; border: 1px solid var(--gold); color: #fff;
      padding: 8px 14px; border-radius: 999px; font-size: 12.5px; font-weight: 700;
      box-shadow: 0 8px 24px rgba(0,0,0,.55); max-width: 90vw; text-align: center;
    }
  </style>
</head>
<body>
  <!-- 1) LOGIN / MODE SELECTION -->
  <div id="loginView">
    <div class="login-card">
      <div>
        <div class="brand-head">
          <img src="/icon.png" alt="JA" onerror="this.style.display='none'" />
          <div>
            <div class="brand-title">JA Proyecciones Lab</div>
            <div class="brand-sub">Control Remoto Wi-Fi · v${safeVersion}</div>
          </div>
        </div>

        <div class="mode-grid">
          <button id="modeOpBtn" class="mode-card selected" type="button" onclick="selectMode('operator')">
            <div class="m-ico">🎛</div>
            <div class="m-name">Cabina (Operador)</div>
            <div class="m-desc">Control completo: Biblia, Himnario, Medios, Honores y Audio.</div>
          </button>
          <button id="modePrBtn" class="mode-card" type="button" onclick="selectMode('preacher')">
            <div class="m-ico">🎤</div>
            <div class="m-name">Predicador</div>
            <div class="m-desc">Botones grandes Anterior / Siguiente para diapositivas y citas.</div>
          </button>
        </div>
      </div>

      <div>
        <div id="pinSection">
          <div id="pinLabel" style="text-align:center;font-size:12px;color:var(--muted);font-weight:600;">PIN de seguridad (4 dígitos)</div>
          <div class="pin-display" id="pinDisplay">
            <div class="pin-dot"></div><div class="pin-dot"></div><div class="pin-dot"></div><div class="pin-dot"></div>
          </div>
          <div class="keypad">
            <button class="btn key-btn" type="button" onclick="tapKey('1')">1</button>
            <button class="btn key-btn" type="button" onclick="tapKey('2')">2</button>
            <button class="btn key-btn" type="button" onclick="tapKey('3')">3</button>
            <button class="btn key-btn" type="button" onclick="tapKey('4')">4</button>
            <button class="btn key-btn" type="button" onclick="tapKey('5')">5</button>
            <button class="btn key-btn" type="button" onclick="tapKey('6')">6</button>
            <button class="btn key-btn" type="button" onclick="tapKey('7')">7</button>
            <button class="btn key-btn" type="button" onclick="tapKey('8')">8</button>
            <button class="btn key-btn" type="button" onclick="tapKey('9')">9</button>
            <button class="btn key-btn btn-danger" type="button" onclick="clearPin()">C</button>
            <button class="btn key-btn" type="button" onclick="tapKey('0')">0</button>
            <button class="btn key-btn" type="button" onclick="backPin()">⌫</button>
          </div>
        </div>
        <div class="err-msg" id="loginErr"></div>
        <button class="btn btn-gold" style="width:100%;min-height:46px;font-size:15px;" type="button" onclick="doLogin()">
          Conectar a cabina →
        </button>
      </div>
    </div>
  </div>

  <!-- 2) PREACHER MODE -->
  <div id="preacherView" class="shell hidden">
    <div class="topbar">
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="conn-pill" id="prConn"><span class="dot"></span>En línea</span>
        <strong style="font-size:13.5px;">🎤 Modo Predicador</strong>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <span class="time-txt" id="prClock" style="font-size:13px;font-weight:800;color:var(--gold);">00:00</span>
        <button class="btn btn-sm" type="button" onclick="openLiveFrameModal()">📷 Pantalla</button>
        <button class="btn btn-sm" type="button" onclick="logoutToLogin()">⇄ Modo</button>
      </div>
    </div>
    <div id="prLockBanner" class="lock-banner hidden">🔒 Salidas bloqueadas desde la computadora de cabina</div>
    <div class="preacher-body" id="prSwipeArea">
      <div class="stage-card" id="prStageCard">
        <div class="stage-label">
          <span id="prStageBadge">● EN VIVO</span>
          <span id="prPageBadge" style="color:var(--gold);"></span>
        </div>
        <div class="stage-title" id="prTitle">Esperando contenido en pantalla...</div>
        <div class="stage-text hidden" id="prText"></div>
      </div>
      <div class="preacher-right-col" style="display:flex;flex-direction:column;gap:10px;margin-top:auto;">
        <div class="next-card" id="prNextCard">
          Siguiente en programa: <strong id="prNextTitle">—</strong>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button class="btn btn-sm" id="prBlackBtn" type="button" onclick="sendAction({type:'toggle-black'})">🖥 Pantalla Negra</button>
        </div>
        <div class="preacher-controls">
          <button class="btn giant-btn" type="button" onclick="sendAction({type:'smart-step',direction:'prev'})">◀ ANTERIOR</button>
          <button class="btn btn-gold giant-btn" type="button" onclick="sendAction({type:'smart-step',direction:'next'})">SIGUIENTE ▶</button>
        </div>
      </div>
    </div>
  </div>

  <!-- 3) OPERATOR MODE (Responsive 2-Pane on Tablet/iPad/Landscape + Collapsible Dock on Mobile Portrait) -->
  <div id="operatorView" class="shell hidden">
    <div class="topbar">
      <div style="display:flex;align-items:center;gap:7px;min-width:0;">
        <span class="conn-pill" id="opConn"><span class="dot"></span>En línea</span>
        <strong style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">🎛 Cabina JA</strong>
      </div>
      <div style="display:flex;align-items:center;gap:5px;">
        <button class="btn btn-sm mobile-dock-toggle" id="dockToggleBtn" type="button" onclick="toggleMobileDock()">🎛 Controles ▴</button>
        <button class="btn btn-sm" type="button" onclick="openLiveFrameModal()">📷 Ver</button>
        <button class="btn btn-sm" type="button" onclick="logoutToLogin()">⇄ Modo</button>
      </div>
    </div>

    <div id="opLockBanner" class="lock-banner hidden">🔒 Salidas bloqueadas desde la PC principal</div>

    <div class="op-workspace">
      <!-- LEFT DOCK (iPad/Landscape) / TOP COLLAPSIBLE DOCK (Mobile Portrait) -->
      <aside class="op-dock" id="opDock">
        <div class="op-dock-inner">
          <div class="op-status-strip">
            <div class="mini-mon prev">
              <div class="mini-mon-k"><span>Vista Previa</span></div>
              <div class="mini-mon-v" id="opPrevTitle">Sin contenido</div>
            </div>
            <div class="mini-mon live">
              <div class="mini-mon-k"><span>● En Vivo</span><span id="opOutName" style="color:#6ee7b7;"></span></div>
              <div class="mini-mon-v" id="opLiveTitle">Fondo / Sin señal</div>
            </div>
          </div>

          <div id="opFreezeBanner" class="freeze-banner hidden">
            <span>❄ Congelado: <span id="opFreezeLabel"></span></span>
            <div style="display:flex;gap:5px;">
              <button class="btn btn-xs" id="opFreezeMuteBtn" type="button" onclick="sendAction({type:'set-mute'})">🔊 Audio</button>
              <button class="btn btn-xs btn-gold" type="button" onclick="sendAction({type:'toggle-freeze',force:false})">Descong.</button>
            </div>
          </div>

          <div class="op-dock-collapsible" style="flex-direction:column;">
            <div class="switcher-bar">
              <button class="btn btn-primary sw-btn sw-project" type="button" onclick="sendAction({type:'project-preview'})">▶ Proyectar Previa</button>
              <button class="btn sw-btn" id="swBlack" type="button" onclick="sendAction({type:'toggle-black'})">🖥 Negro</button>
              <button class="btn sw-btn" id="swLogo" type="button" onclick="sendAction({type:'toggle-logo'})">✦ Logo JA</button>
              <button class="btn sw-btn" id="swText" type="button" onclick="sendAction({type:'clear-text'})">T Sin texto</button>
              <button class="btn sw-btn" id="swFreeze" type="button" onclick="sendAction({type:'toggle-freeze'})">❄ Congelar</button>
              <button class="btn sw-btn" id="swTrans" type="button" onclick="toggleTransition()">◐ Fundido</button>
              <button class="btn btn-danger sw-btn" type="button" onclick="sendAction({type:'clear-program'})">✕ Limpiar</button>
            </div>

            <div id="opTransport" class="transport-bar hidden">
              <button class="btn btn-xs" id="trPlay" type="button" onclick="togglePlaySession()">▶</button>
              <button class="btn btn-xs" type="button" onclick="sendAction({type:'session-cmd',action:'stop'})">⏹</button>
              <span class="time-txt" id="trTime">00:00 / 00:00</span>
              <input class="slider" id="trSeek" type="range" min="0" max="100" value="0" onpointerdown="isSeeking=true" ontouchstart="isSeeking=true" oninput="isSeeking=true;document.getElementById('trTime').textContent=fmtTime(this.value)+' / '+fmtTime(this.max)" onchange="isSeeking=false;seekSession(this.value)" onpointerup="isSeeking=false" onblur="isSeeking=false" />
              <button class="btn btn-xs" id="trMute" type="button" onclick="sendAction({type:'set-mute'})">🔊</button>
            </div>

            <div id="opSoloBar" class="solo-bar hidden">
              <div style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                ♫ <strong id="soloTitle">Solo audio</strong>
              </div>
              <div style="display:flex;gap:4px;flex-shrink:0;">
                <button class="btn btn-xs" id="soloPlayBtn" type="button" onclick="toggleSoloAudio()">⏸</button>
                <button class="btn btn-xs" id="soloMuteBtn" type="button" onclick="toggleSoloMute()">🔊</button>
                <button class="btn btn-xs btn-danger" type="button" onclick="sendAction({type:'solo-audio-cmd',action:'stop'})">⏹</button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <!-- RIGHT LIBRARY WORKSPACE -->
      <main class="op-main">
        <!-- Top tabs shown on iPad / Tablet / Landscape -->
        <div class="op-top-tabs">
          <button class="op-top-tab active" data-tab="programs" onclick="switchTab('programs')">📋 Programa</button>
          <button class="op-top-tab" data-tab="bibles" onclick="switchTab('bibles')">📖 Biblia</button>
          <button class="op-top-tab" data-tab="hymnal" onclick="switchTab('hymnal')">🎵 Himnario</button>
          <button class="op-top-tab" data-tab="media" onclick="switchTab('media')">🎬 Medios</button>
          <button class="op-top-tab" data-tab="honors" onclick="switchTab('honors')">⚜ Honores</button>
          <button class="op-top-tab" data-tab="presentations" onclick="switchTab('presentations')">📊 Diapos</button>
        </div>

        <div class="op-content" id="opTabBody"></div>
      </main>
    </div>

    <!-- Bottom tabs shown on Mobile Portrait -->
    <nav class="tabbar">
      <button class="tab-btn active" data-tab="programs" onclick="switchTab('programs')"><span class="ti">📋</span>Programa</button>
      <button class="tab-btn" data-tab="bibles" onclick="switchTab('bibles')"><span class="ti">📖</span>Biblia</button>
      <button class="tab-btn" data-tab="hymnal" onclick="switchTab('hymnal')"><span class="ti">🎵</span>Himnario</button>
      <button class="tab-btn" data-tab="media" onclick="switchTab('media')"><span class="ti">🎬</span>Medios</button>
      <button class="tab-btn" data-tab="honors" onclick="switchTab('honors')"><span class="ti">⚜</span>Honores</button>
      <button class="tab-btn" data-tab="presentations" onclick="switchTab('presentations')"><span class="ti">📊</span>Diapos</button>
    </nav>
  </div>

  <!-- Live Frame Modal -->
  <div id="frameModal" class="modal-bg hidden" onclick="closeLiveFrameModal()">
    <div class="modal-box" onclick="event.stopPropagation()">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong>Vista actual del proyector</strong>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm btn-primary" type="button" onclick="refreshLiveFrame()">↻ Actualizar</button>
          <button class="btn btn-sm" type="button" onclick="closeLiveFrameModal()">✕</button>
        </div>
      </div>
      <img id="frameImg" alt="Pantalla en vivo" />
      <div id="frameEmpty" class="hidden" style="text-align:center;color:var(--muted);padding:24px;font-size:13px;">
        La ventana de proyección externa no está abierta en este momento.
      </div>
    </div>
  </div>

  <div id="toast" class="hidden"></div>

  <script>
    const LS_TOKEN = 'ja_remote_token_v1';
    const LS_MODE  = 'ja_remote_mode_v1';
    const LS_VIEW  = 'ja_remote_viewmode_v1';

    let selectedMode = localStorage.getItem(LS_MODE) || 'operator';
    let viewMode = localStorage.getItem(LS_VIEW) || 'grid'; // 'grid' | 'list'
    let bibleViewMode = 'read'; // 'read' | 'grid'
    let pinValue = '';
    let pinLength = 4;
    let pinRequired = true;
    let isSeeking = false;
    let authToken = localStorage.getItem(LS_TOKEN) || '';
    let liveState = null;
    let evtSource = null;
    let currentTab = 'programs';
    let mobileDockCollapsed = false;

    let hymnalState = { sub: 'hymnal', q: '', page: 1 };
    let mediaState = { kind: 'video', q: '' };
    let honorsState = { section: 'honores', q: '' };
    let bibleState = { versionId: '', book: '', chapter: 1, query: '', selectedVerse: null };
    let searchTimers = {};

    function esc(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    }
    function escJs(s) {
      return String(s == null ? '' : s)
        .replace(/\\\\/g, '\\\\\\\\')
        .replace(/'/g, "\\\\'")
        .replace(/"/g, '&quot;')
        .replace(/\\r/g, ' ')
        .replace(/\\n/g, ' ')
        .replace(/</g, '\\\\u003c')
        .replace(/>/g, '\\\\u003e');
    }
    function thumbUrl(assetId) {
      return '/api/asset-thumb?id=' + encodeURIComponent(assetId) + '&token=' + encodeURIComponent(authToken);
    }
    function fmtTime(sec) {
      sec = Math.max(0, Math.floor(Number(sec) || 0));
      const m = Math.floor(sec / 60), s = sec % 60;
      return String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
    }
    let toastTimer = null;
    function showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.remove('hidden');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.add('hidden'), 2500);
    }

    function setViewMode(m) {
      viewMode = m === 'list' ? 'list' : 'grid';
      localStorage.setItem(LS_VIEW, viewMode);
      loadTab(currentTab);
    }
    function viewToggleHtml() {
      return '<div class="view-toggle">' +
        '<button type="button" class="' + (viewMode === 'grid' ? 'active' : '') + '" onclick="setViewMode(\\'grid\\')" title="Vista en cuadrícula">⊞</button>' +
        '<button type="button" class="' + (viewMode === 'list' ? 'active' : '') + '" onclick="setViewMode(\\'list\\')" title="Vista en lista">☰</button>' +
      '</div>';
    }

    function toggleMobileDock() {
      mobileDockCollapsed = !mobileDockCollapsed;
      document.getElementById('opDock').classList.toggle('collapsed', mobileDockCollapsed);
      document.getElementById('dockToggleBtn').textContent = mobileDockCollapsed ? '🎛 Controles ▾' : '🎛 Controles ▴';
    }

    function selectMode(m) {
      selectedMode = m;
      document.getElementById('modeOpBtn').classList.toggle('selected', m === 'operator');
      document.getElementById('modePrBtn').classList.toggle('selected', m === 'preacher');
    }
    function buildPinDots() {
      const disp = document.getElementById('pinDisplay');
      const lbl = document.getElementById('pinLabel');
      if (lbl) lbl.textContent = 'PIN de seguridad (' + pinLength + ' dígitos)';
      if (disp) {
        disp.innerHTML = Array.from({ length: pinLength }, () => '<div class="pin-dot"></div>').join('');
      }
      renderPinDots();
    }
    function renderPinDots() {
      document.querySelectorAll('#pinDisplay .pin-dot').forEach((d, i) => {
        d.textContent = i < pinValue.length ? '●' : '';
        d.classList.toggle('filled', i < pinValue.length);
      });
    }
    function tapKey(k) {
      if (pinValue.length >= pinLength) return;
      pinValue += k;
      renderPinDots();
      if (pinValue.length === pinLength) doLogin();
    }
    function backPin() { pinValue = pinValue.slice(0, -1); renderPinDots(); }
    function clearPin() { pinValue = ''; renderPinDots(); }

    async function init() {
      selectMode(selectedMode);
      setInterval(() => {
        const now = new Date();
        const t = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
        const el = document.getElementById('prClock');
        if (el) el.textContent = t;
      }, 1000);

      try {
        const res = await fetch('/api/info');
        const info = await res.json();
        pinRequired = !!info.pinRequired;
        pinLength = Math.max(4, Math.min(6, Number(info.pinLength) || 4));
        buildPinDots();
        document.getElementById('pinSection').classList.toggle('hidden', !pinRequired);

        if (authToken) {
          const check = await fetch('/api/state?token=' + encodeURIComponent(authToken) + '&mode=' + encodeURIComponent(selectedMode));
          if (check.ok) {
            const data = await check.json();
            selectedMode = data.mode || selectedMode;
            enterApp(data.state);
            return;
          } else {
            localStorage.removeItem(LS_TOKEN);
            authToken = '';
          }
        }
      } catch {
        document.getElementById('loginErr').textContent = 'No se pudo conectar con la cabina.';
      }
    }

    async function doLogin() {
      const errEl = document.getElementById('loginErr');
      errEl.textContent = '';
      try {
        const res = await fetch('/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: pinValue, mode: selectedMode })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          errEl.textContent = data.error || 'PIN incorrecto.';
          pinValue = '';
          renderPinDots();
          return;
        }
        authToken = data.token || '';
        localStorage.setItem(LS_TOKEN, authToken);
        localStorage.setItem(LS_MODE, selectedMode);
        enterApp(data.state);
      } catch {
        errEl.textContent = 'Sin conexión con la computadora de cabina.';
      }
    }

    function logoutToLogin() {
      if (evtSource) { evtSource.close(); evtSource = null; }
      localStorage.removeItem(LS_TOKEN);
      authToken = '';
      pinValue = '';
      renderPinDots();
      document.getElementById('operatorView').classList.add('hidden');
      document.getElementById('preacherView').classList.add('hidden');
      document.getElementById('loginView').classList.remove('hidden');
    }

    function enterApp(initialState) {
      document.getElementById('loginView').classList.add('hidden');
      if (selectedMode === 'preacher') {
        document.getElementById('operatorView').classList.add('hidden');
        document.getElementById('preacherView').classList.remove('hidden');
        attachPreacherSwipe();
      } else {
        document.getElementById('preacherView').classList.add('hidden');
        document.getElementById('operatorView').classList.remove('hidden');
        loadTab(currentTab);
      }
      if (initialState) applyState(initialState);
      connectSse();
    }

    function setConnOnline(ok) {
      ['opConn', 'prConn'].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.toggle('offline', !ok);
        el.innerHTML = '<span class="dot"></span>' + (ok ? 'En línea' : 'Reconectando...');
      });
    }

    function connectSse() {
      if (evtSource) evtSource.close();
      const url = '/api/events?token=' + encodeURIComponent(authToken) + '&mode=' + encodeURIComponent(selectedMode);
      evtSource = new EventSource(url);
      evtSource.onopen = () => setConnOnline(true);
      evtSource.addEventListener('state', (ev) => {
        setConnOnline(true);
        try { applyState(JSON.parse(ev.data)); } catch {}
      });
      evtSource.onerror = () => setConnOnline(false);
    }

    async function apiFetch(path, opts) {
      const headers = Object.assign({ 'X-Remote-Token': authToken, 'X-Remote-Mode': selectedMode }, (opts && opts.headers) || {});
      const res = await fetch(path, Object.assign({}, opts, { headers }));
      if (res.status === 401) {
        showToast('Sesión expirada. Ingresa el PIN.');
        logoutToLogin();
        return null;
      }
      const data = await res.json();
      if (!res.ok || data.ok === false) {
        if (data.error) showToast(data.error);
        return null;
      }
      return data;
    }

    async function sendAction(body) {
      const data = await apiFetch('/api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (data && data.state) {
        applyState(data.state);
        if (data.state.lastError) showToast(data.state.lastError);
      }
    }

    function applyState(st) {
      liveState = st;
      const out = st.output;
      const sc = out && out.scene;

      // Preacher view
      document.getElementById('prLockBanner').classList.toggle('hidden', !st.outputsLocked);
      const prCard = document.getElementById('prStageCard');
      prCard.classList.toggle('is-black', !!(out && out.isBlack));
      prCard.classList.toggle('is-frozen', !!(out && out.isFrozen));

      document.getElementById('prStageBadge').textContent =
        out && out.isBlack ? '🖥 PANTALLA NEGRA' : out && out.isFrozen ? '❄ PANTALLA CONGELADA' : '● EN VIVO';
      document.getElementById('prPageBadge').textContent =
        sc && sc.pdfPage ? ('Pág. ' + sc.pdfPage.pageNumber + (sc.pdfPage.totalPages ? ' / ' + sc.pdfPage.totalPages : '')) : (sc && sc.bibleRef ? sc.bibleRef : '');
      document.getElementById('prTitle').textContent = sc ? sc.label : 'Fondo / Sin contenido activo';
      const prText = document.getElementById('prText');
      const bodyText = sc ? (sc.bibleText || sc.manualBody || '') : '';
      if (bodyText) { prText.textContent = bodyText; prText.classList.remove('hidden'); }
      else { prText.classList.add('hidden'); }
      document.getElementById('prNextTitle').textContent =
        st.nextCue ? (st.nextCue.title + ' (' + st.nextCue.blockTitle + ')') : 'Sin siguiente elemento';
      document.getElementById('prBlackBtn').classList.toggle('btn-danger', !!(out && out.isBlack));

      // Operator view
      document.getElementById('opLockBanner').classList.toggle('hidden', !st.outputsLocked);
      document.getElementById('opPrevTitle').textContent = st.preview ? st.preview.label : 'Sin contenido';
      document.getElementById('opLiveTitle').textContent = sc ? sc.label : 'Fondo / Sin señal';
      document.getElementById('opOutName').textContent = out ? out.label : '';

      const frz = document.getElementById('opFreezeBanner');
      frz.classList.toggle('hidden', !(out && out.isFrozen));
      if (out && out.isFrozen) {
        document.getElementById('opFreezeLabel').textContent = out.frozenLabel || 'Imagen fija';
        const fm = document.getElementById('opFreezeMuteBtn');
        fm.textContent = out.muted ? '🔇 Mute' : '🔊 Audio';
        fm.classList.toggle('btn-danger', !!out.muted);
      }

      document.getElementById('swBlack').classList.toggle('btn-danger', !!(out && out.isBlack));
      document.getElementById('swLogo').classList.toggle('btn-active', !!(out && out.showLogoOverlay));
      document.getElementById('swText').classList.toggle('btn-warn', !!(out && out.textCleared));
      const swFrz = document.getElementById('swFreeze');
      swFrz.classList.toggle('btn-warn', !!(out && out.isFrozen));
      swFrz.textContent = out && out.isFrozen ? '❄ Descong.' : '❄ Congelar';
      document.getElementById('swTrans').textContent = st.transitionMs > 0 ? '◐ Fundido' : '✂ Corte';

      const tr = document.getElementById('opTransport');
      if (st.session) {
        tr.classList.remove('hidden');
        document.getElementById('trPlay').textContent = st.session.playing ? '⏸' : '▶';
        if (!isSeeking) {
          document.getElementById('trTime').textContent = fmtTime(st.session.currentTime) + ' / ' + fmtTime(st.session.duration);
          const seek = document.getElementById('trSeek');
          seek.max = Math.max(1, Math.floor(st.session.duration || 1));
          seek.value = Math.min(seek.max, Math.floor(st.session.currentTime || 0));
        }
        const tm = document.getElementById('trMute');
        tm.textContent = out && out.muted ? '🔇' : '🔊';
        tm.classList.toggle('btn-danger', !!(out && out.muted));
      } else {
        tr.classList.add('hidden');
      }

      const sb = document.getElementById('opSoloBar');
      if (st.soloAudio && (st.soloAudio.playing || st.soloAudio.title)) {
        sb.classList.remove('hidden');
        document.getElementById('soloTitle').textContent = st.soloAudio.title || 'Solo audio';
        document.getElementById('soloPlayBtn').textContent = st.soloAudio.playing ? '⏸' : '▶';
        const sm = document.getElementById('soloMuteBtn');
        sm.textContent = st.soloAudio.muted ? '🔇' : '🔊';
        sm.classList.toggle('btn-danger', !!st.soloAudio.muted);
      } else {
        sb.classList.add('hidden');
      }
    }

    function toggleTransition() {
      const nextMs = liveState && liveState.transitionMs > 0 ? 0 : 500;
      sendAction({ type: 'set-transition', transitionMs: nextMs });
    }
    function togglePlaySession() {
      const playing = liveState && liveState.session && liveState.session.playing;
      sendAction({ type: 'session-cmd', action: playing ? 'pause' : 'play' });
    }
    function seekSession(val) { sendAction({ type: 'session-cmd', action: 'seek', value: Number(val) }); }
    function toggleSoloAudio() {
      const playing = liveState && liveState.soloAudio && liveState.soloAudio.playing;
      sendAction({ type: 'solo-audio-cmd', action: playing ? 'pause' : 'play' });
    }
    function toggleSoloMute() {
      const muted = liveState && liveState.soloAudio && liveState.soloAudio.muted;
      sendAction({ type: 'solo-audio-cmd', action: 'mute', muted: !muted });
    }

    function openLiveFrameModal() { document.getElementById('frameModal').classList.remove('hidden'); refreshLiveFrame(); }
    function closeLiveFrameModal() { document.getElementById('frameModal').classList.add('hidden'); }
    async function refreshLiveFrame() {
      const data = await apiFetch('/api/live-frame');
      const img = document.getElementById('frameImg');
      const empty = document.getElementById('frameEmpty');
      if (data && data.image) { img.src = data.image; img.classList.remove('hidden'); empty.classList.add('hidden'); }
      else { img.classList.add('hidden'); empty.classList.remove('hidden'); }
    }

    let swipeAttached = false;
    function attachPreacherSwipe() {
      if (swipeAttached) return;
      swipeAttached = true;
      const el = document.getElementById('prSwipeArea');
      let sx = 0, sy = 0;
      el.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }
      }, { passive: true });
      el.addEventListener('touchend', (e) => {
        if (e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          sendAction({ type: 'smart-step', direction: dx < 0 ? 'next' : 'prev' });
        }
      }, { passive: true });
    }

    function switchTab(tab) {
      currentTab = tab;
      document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
      loadTab(tab);
    }
    function debounceQuery(key, fn) {
      clearTimeout(searchTimers[key]);
      searchTimers[key] = setTimeout(fn, 240);
    }

    async function loadTab(tab) {
      const body = document.getElementById('opTabBody');
      body.innerHTML = '<div style="text-align:center;color:var(--muted);padding:26px;">Cargando...</div>';
      if (tab === 'programs') return renderProgramsTab();
      if (tab === 'bibles') return renderBibleTab();
      if (tab === 'hymnal') return renderHymnalTab();
      if (tab === 'media') return renderMediaTab();
      if (tab === 'honors') return renderHonorsTab();
      if (tab === 'presentations') return renderPresentationsTab('');
    }

    // 1) PROGRAMS TAB
    async function renderProgramsTab() {
      const body = document.getElementById('opTabBody');
      const data = await apiFetch('/api/library?tab=programs');
      if (!data) return;
      const progs = data.programs || [];
      if (progs.length === 0) {
        body.innerHTML = '<div style="text-align:center;color:var(--muted);padding:28px;">No hay programas creados todavía.</div>';
        return;
      }
      const active = progs.find((p) => liveState && p.id === liveState.activeProgramId) || progs[0];
      let html = '<div class="section-hdr">📋 ' + esc(active.title) + '</div>';
      active.blocks.forEach((blk) => {
        html += '<div class="section-hdr" style="color:var(--muted);margin-top:12px;">' + esc(blk.title) + '</div>';
        blk.cues.forEach((c) => {
          const isLive = liveState && liveState.liveCueId === c.id;
          html += '<div class="list-item ' + (isLive ? 'is-live' : '') + '">' +
            '<div class="item-main"><div class="item-title">' + esc(c.title) + '</div><div class="item-sub">' + esc(c.type) + '</div></div>' +
            '<div class="item-acts">' +
              '<button class="btn btn-sm" onclick="sendAction({type:\\'project-cue\\',programId:\\'' + escJs(active.id) + '\\',blockId:\\'' + escJs(blk.id) + '\\',cueId:\\'' + escJs(c.id) + '\\',previewOnly:true})">👁</button>' +
              '<button class="btn btn-sm btn-gold" onclick="sendAction({type:\\'project-cue\\',programId:\\'' + escJs(active.id) + '\\',blockId:\\'' + escJs(blk.id) + '\\',cueId:\\'' + escJs(c.id) + '\\'})">▶</button>' +
            '</div></div>';
        });
      });
      body.innerHTML = html;
    }

    // 2) BIBLE TAB (Enhanced Reading Cards + Quick Grid Mode — preserves search input so mobile keyboard never closes!)
    async function renderBibleTab(resultsOnly) {
      const body = document.getElementById('opTabBody');
      const params = new URLSearchParams({ tab: 'bibles' });
      if (bibleState.versionId) params.set('versionId', bibleState.versionId);
      if (bibleState.query) params.set('q', bibleState.query);
      else {
        if (bibleState.book) params.set('book', bibleState.book);
        if (bibleState.chapter) params.set('chapter', String(bibleState.chapter));
      }
      const data = await apiFetch('/api/library?' + params.toString());
      if (!data) return;

      const versions = data.versions || [];
      if (versions.length === 0) {
        body.innerHTML = '<div style="text-align:center;color:var(--muted);padding:28px;">No hay Biblias importadas en la PC.</div>';
        return;
      }
      bibleState.versionId = data.versionId || versions[0].id;
      if (!bibleState.query) {
        bibleState.book = data.book || '';
        bibleState.chapter = data.chapter || 1;
      }

      const verses = data.verses || [];
      const liveRef = liveState && liveState.output && liveState.output.scene ? liveState.output.scene.bibleRef : null;

      let resHtml = '';
      if (!bibleState.query) {
        resHtml += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">' +
          '<select class="select" style="flex:0.8;min-width:86px;" onchange="onBibleVersion(this.value)">' +
          versions.map((v) => '<option value="' + esc(v.id) + '" ' + (v.id === bibleState.versionId ? 'selected' : '') + '>' + esc(v.abbreviation || v.name) + '</option>').join('') +
          '</select>' +
          '<select class="select" style="flex:1.5;min-width:125px;" onchange="onBibleBook(this.value)">' +
          (data.books || []).map((b) => '<option value="' + esc(b) + '" ' + (b === bibleState.book ? 'selected' : '') + '>' + esc(b) + '</option>').join('') +
          '</select>' +
          '<select class="select" style="width:82px;" onchange="onBibleChapter(this.value)">' +
          (data.chapters || []).map((c) => '<option value="' + c + '" ' + (c === bibleState.chapter ? 'selected' : '') + '>Cap ' + c + '</option>').join('') +
          '</select></div>';
      }

      if (bibleState.query && verses.length > 1) {
        const sameChap = verses.every((v) => v.book === verses[0].book && v.chapter === verses[0].chapter);
        if (sameChap) {
          const minV = Math.min(...verses.map((v) => v.verse)), maxV = Math.max(...verses.map((v) => v.verse));
          resHtml += '<button class="btn btn-gold" style="width:100%;margin-bottom:10px;" onclick="projectBible(\\'' + escJs(verses[0].book) + '\\',' + verses[0].chapter + ',' + minV + ',' + maxV + ',false)">▶ Proyectar rango (' + esc(verses[0].book) + ' ' + verses[0].chapter + ':' + minV + '-' + maxV + ')</button>';
        }
      }

      if (!bibleState.query && bibleViewMode === 'grid') {
        const picked = verses.find((v) => v.verse === bibleState.selectedVerse) || verses[0] || null;
        if (picked) {
          resHtml += '<div class="verse-card ' + (liveRef === (picked.book + ' ' + picked.chapter + ':' + picked.verse) ? 'is-live' : '') + '">' +
            '<div class="verse-head"><span class="verse-ref">' + esc(picked.book) + ' ' + picked.chapter + ':' + picked.verse + '</span>' +
            '<div class="item-acts">' +
              '<button class="btn btn-sm" onclick="event.stopPropagation();projectBible(\\'' + escJs(picked.book) + '\\',' + picked.chapter + ',' + picked.verse + ',' + picked.verse + ',true)">👁 Previa</button>' +
              '<button class="btn btn-sm btn-gold" onclick="event.stopPropagation();projectBible(\\'' + escJs(picked.book) + '\\',' + picked.chapter + ',' + picked.verse + ',' + picked.verse + ',false)">▶ Proyectar</button>' +
            '</div></div>' +
            '<div class="verse-body">' + esc(picked.text) + '</div></div>';
        }
        resHtml += '<div class="section-hdr">Versículos — ' + esc(bibleState.book) + ' ' + bibleState.chapter + '</div>' +
          '<div class="bible-num-grid">' +
          verses.map((v) => '<button class="num-cell ' + (picked && picked.verse === v.verse ? 'active' : '') + '" onclick="pickGridVerse(' + v.verse + ')">' + v.verse + '</button>').join('') +
          '</div>';
        resHtml += '<div class="section-hdr">Capítulos</div><div class="bible-num-grid">' +
          (data.chapters || []).map((c) => '<button class="num-cell ' + (c === bibleState.chapter ? 'active' : '') + '" onclick="onBibleChapter(' + c + ')">' + c + '</button>').join('') +
          '</div>';
        resHtml += '<div class="section-hdr">Libros</div><div class="books-grid">' +
          (data.books || []).map((b) => '<button class="book-cell ' + (b === bibleState.book ? 'active' : '') + '" onclick="onBibleBook(\\'' + escJs(b) + '\\')">' + esc(b) + '</button>').join('') +
          '</div>';
      } else {
        if (verses.length === 0) {
          resHtml += '<div style="text-align:center;color:var(--muted);padding:24px;">Sin versículos encontrados.</div>';
        } else {
          verses.forEach((v) => {
            const ref = v.book + ' ' + v.chapter + ':' + v.verse;
            resHtml += '<div class="verse-card ' + (liveRef === ref ? 'is-live' : '') + '" onclick="projectBible(\\'' + escJs(v.book) + '\\',' + v.chapter + ',' + v.verse + ',' + v.verse + ',true)">' +
              '<div class="verse-head">' +
                '<span class="verse-ref">' + esc(ref) + '</span>' +
                '<div class="item-acts">' +
                  '<button class="btn btn-xs" onclick="event.stopPropagation();projectBible(\\'' + escJs(v.book) + '\\',' + v.chapter + ',' + v.verse + ',' + v.verse + ',true)">👁 Previa</button>' +
                  '<button class="btn btn-xs btn-gold" onclick="event.stopPropagation();projectBible(\\'' + escJs(v.book) + '\\',' + v.chapter + ',' + v.verse + ',' + v.verse + ',false)">▶ Proyectar</button>' +
                '</div>' +
              '</div>' +
              '<div class="verse-body">' + esc(v.text) + '</div>' +
            '</div>';
          });
        }
      }

      const existingResults = resultsOnly ? document.getElementById('bibResults') : null;
      if (existingResults) {
        existingResults.innerHTML = resHtml;
        const clearBtn = document.getElementById('bibClearBtn');
        if (clearBtn) clearBtn.classList.toggle('hidden', !bibleState.query);
        return;
      }

      body.innerHTML =
        '<div class="sticky-toolbar">' +
          '<div class="search-row">' +
            '<input class="input" id="bibSearchInput" placeholder="Buscar cita (Juan 3:15-18) o texto..." value="' + esc(bibleState.query) + '" oninput="onBibleSearch(this.value)" />' +
            '<button id="bibClearBtn" class="btn btn-sm ' + (bibleState.query ? '' : 'hidden') + '" onclick="clearBibleSearch()">✕</button>' +
            '<div class="view-toggle">' +
              '<button type="button" class="' + (bibleViewMode === 'read' ? 'active' : '') + '" onclick="bibleViewMode=\\'read\\';renderBibleTab(false)" title="Lectura de versículos">📄</button>' +
              '<button type="button" class="' + (bibleViewMode === 'grid' ? 'active' : '') + '" onclick="bibleViewMode=\\'grid\\';renderBibleTab(false)" title="Cuadrícula rápida">⊞</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div id="bibResults">' + resHtml + '</div>';
    }
    function pickGridVerse(vNum) {
      bibleState.selectedVerse = vNum;
      projectBible(bibleState.book, bibleState.chapter, vNum, vNum, true);
      renderBibleTab(true);
    }
    function onBibleSearch(val) { bibleState.query = val; debounceQuery('bible', () => renderBibleTab(true)); }
    function clearBibleSearch() { bibleState.query = ''; renderBibleTab(false); }
    function onBibleVersion(v) { bibleState.versionId = v; bibleState.book = ''; bibleState.chapter = 1; bibleState.selectedVerse = null; renderBibleTab(true); }
    function onBibleBook(b) { bibleState.book = b; bibleState.chapter = 1; bibleState.selectedVerse = null; renderBibleTab(true); }
    function onBibleChapter(c) { bibleState.chapter = Number(c); bibleState.selectedVerse = null; renderBibleTab(true); }
    function projectBible(book, chapter, vStart, vEnd, previewOnly) {
      sendAction({ type: 'project-bible', versionId: bibleState.versionId, book, chapter, verseStart: vStart, verseEnd: vEnd, previewOnly });
    }

    // 3) HYMNAL / CANTOS TAB (Grid + List + Pagination — preserves search input!)
    async function renderHymnalTab(resultsOnly) {
      const body = document.getElementById('opTabBody');
      const params = new URLSearchParams({
        tab: hymnalState.sub,
        q: hymnalState.q,
        page: String(hymnalState.page),
        pageSize: '36'
      });
      const data = await apiFetch('/api/library?' + params.toString());
      if (!data) return;

      const col = hymnalState.sub === 'cantos' ? 'cantos-juveniles' : 'himnario';
      let resHtml = '';
      const items = data.items || [];
      if (items.length === 0) {
        resHtml += '<div style="text-align:center;color:var(--muted);padding:24px;">Sin himnos o cantos en esta colección.</div>';
      } else if (viewMode === 'grid') {
        resHtml += '<div class="cards-grid">';
        items.forEach((it) => {
          const num = it.hymnNumber != null ? String(it.hymnNumber).padStart(3, '0') : '♪';
          resHtml += '<div class="grid-card">' +
            '<div class="card-thumb hymn-bg" onclick="sendAction({type:\\'project-hymnal\\',collectionId:\\'' + col + '\\',itemId:\\'' + escJs(it.id) + '\\',previewOnly:true})">' +
              '<span class="card-badge">' + (it.mediaType === 'audio' ? 'AUDIO' : 'VIDEO') + '</span>' +
              '<div class="card-big-num">' + esc(num) + '</div>' +
            '</div>' +
            '<div class="card-body">' +
              '<div class="card-title">' + esc(it.title) + '</div>' +
              '<div class="card-acts">' +
                '<button class="btn btn-gold" onclick="sendAction({type:\\'project-hymnal\\',collectionId:\\'' + col + '\\',itemId:\\'' + escJs(it.id) + '\\'})">▶ Proy.</button>' +
                '<button class="btn" onclick="sendAction({type:\\'project-hymnal\\',collectionId:\\'' + col + '\\',itemId:\\'' + escJs(it.id) + '\\',audioOnly:true})">♫ Audio</button>' +
              '</div>' +
            '</div></div>';
        });
        resHtml += '</div>';
      } else {
        items.forEach((it) => {
          const num = it.hymnNumber != null ? String(it.hymnNumber).padStart(3, '0') + ' · ' : '';
          resHtml += '<div class="list-item">' +
            '<div class="item-main"><div class="item-title">' + esc(num + it.title) + '</div></div>' +
            '<div class="item-acts">' +
              '<button class="btn btn-sm" onclick="sendAction({type:\\'project-hymnal\\',collectionId:\\'' + col + '\\',itemId:\\'' + escJs(it.id) + '\\',audioOnly:true})">♫</button>' +
              '<button class="btn btn-sm btn-gold" onclick="sendAction({type:\\'project-hymnal\\',collectionId:\\'' + col + '\\',itemId:\\'' + escJs(it.id) + '\\'})">▶</button>' +
            '</div></div>';
        });
      }

      if ((data.totalPages || 1) > 1) {
        resHtml += '<div class="pager">' +
          '<button class="btn btn-sm" ' + (data.page <= 1 ? 'disabled' : '') + ' onclick="hymnalState.page=' + (data.page - 1) + ';renderHymnalTab(true)">◀ Anterior</button>' +
          '<span>Página ' + data.page + ' / ' + data.totalPages + ' (' + data.total + ')</span>' +
          '<button class="btn btn-sm" ' + (data.page >= data.totalPages ? 'disabled' : '') + ' onclick="hymnalState.page=' + (data.page + 1) + ';renderHymnalTab(true)">Siguiente ▶</button>' +
        '</div>';
      }

      const existingResults = resultsOnly ? document.getElementById('hymResults') : null;
      if (existingResults) {
        existingResults.innerHTML = resHtml;
        return;
      }

      body.innerHTML =
        '<div class="sticky-toolbar">' +
          '<div class="pill-row">' +
            '<button class="pill ' + (hymnalState.sub === 'hymnal' ? 'active' : '') + '" onclick="hymnalState.sub=\\'hymnal\\';hymnalState.page=1;renderHymnalTab(false)">🎵 Himnario</button>' +
            '<button class="pill ' + (hymnalState.sub === 'cantos' ? 'active' : '') + '" onclick="hymnalState.sub=\\'cantos\\';hymnalState.page=1;renderHymnalTab(false)">🎶 Cantos JA</button>' +
          '</div>' +
          '<div class="search-row">' +
            '<input class="input" id="hymSearch" placeholder="Número (001, 412) o título..." value="' + esc(hymnalState.q) + '" oninput="hymnalState.q=this.value;hymnalState.page=1;debounceQuery(\\'hym\\',()=>renderHymnalTab(true))" />' +
            viewToggleHtml() +
          '</div>' +
        '</div>' +
        '<div id="hymResults">' + resHtml + '</div>';
    }

    // 4) SECTIONED MEDIA TAB (Videos | Imágenes | Audio | Fondos | YouTube — NEVER mixes Honors!)
    async function renderMediaTab(resultsOnly) {
      const body = document.getElementById('opTabBody');
      const params = new URLSearchParams({ tab: 'media', kind: mediaState.kind, q: mediaState.q });
      const data = await apiFetch('/api/library?' + params.toString());
      if (!data) return;
      const c = data.counts || {};

      const pills = [
        { k: 'video', label: '🎬 Videos', n: c.video || 0 },
        { k: 'image', label: '🖼 Imágenes', n: c.image || 0 },
        { k: 'audio', label: '🎵 Audio', n: c.audio || 0 },
        { k: 'backgrounds', label: '🎨 Fondos', n: c.backgrounds || 0 },
        { k: 'youtube', label: '▶ YouTube', n: c.youtube || 0 },
      ];

      let resHtml = '';
      if (mediaState.kind === 'youtube') {
        const yt = data.youtube || [];
        if (yt.length === 0) {
          resHtml += '<div style="text-align:center;color:var(--muted);padding:24px;">No hay videos de YouTube guardados.</div>';
        } else if (viewMode === 'grid') {
          resHtml += '<div class="cards-grid">';
          yt.forEach((v) => {
            resHtml += '<div class="grid-card">' +
              '<div class="card-thumb" onclick="sendAction({type:\\'project-youtube\\',videoId:\\'' + escJs(v.videoId) + '\\',previewOnly:true})">' +
                '<img loading="lazy" src="' + esc(v.thumbnailUrl) + '" alt="" />' +
                '<span class="card-badge">YT</span>' +
              '</div>' +
              '<div class="card-body">' +
                '<div class="card-title">' + esc(v.title) + '</div>' +
                '<div class="card-acts">' +
                  '<button class="btn btn-gold" onclick="sendAction({type:\\'project-youtube\\',videoId:\\'' + escJs(v.videoId) + '\\'})">▶ Proy.</button>' +
                  '<button class="btn" onclick="sendAction({type:\\'project-youtube\\',videoId:\\'' + escJs(v.videoId) + '\\',audioOnly:true})">♫ Audio</button>' +
                '</div>' +
              '</div></div>';
          });
          resHtml += '</div>';
        } else {
          yt.forEach((v) => {
            resHtml += '<div class="list-item">' +
              '<img class="list-thumb" loading="lazy" src="' + esc(v.thumbnailUrl) + '" alt="" />' +
              '<div class="item-main"><div class="item-title">' + esc(v.title) + '</div></div>' +
              '<div class="item-acts">' +
                '<button class="btn btn-sm" onclick="sendAction({type:\\'project-youtube\\',videoId:\\'' + escJs(v.videoId) + '\\',audioOnly:true})">♫</button>' +
                '<button class="btn btn-sm btn-gold" onclick="sendAction({type:\\'project-youtube\\',videoId:\\'' + escJs(v.videoId) + '\\'})">▶</button>' +
              '</div></div>';
          });
        }
      } else {
        const assets = data.assets || [];
        if (assets.length === 0) {
          resHtml += '<div style="text-align:center;color:var(--muted);padding:24px;">No hay archivos en esta sección.</div>';
        } else if (viewMode === 'grid') {
          resHtml += '<div class="cards-grid">';
          assets.forEach((a) => {
            const bgCls = a.mediaType === 'audio' ? 'audio-bg' : 'video-bg';
            const ico = a.mediaType === 'video' ? '🎬' : a.mediaType === 'audio' ? '🎵' : '🖼';
            const thumb = a.hasThumb
              ? '<img loading="lazy" src="' + thumbUrl(a.id) + '" alt="" />'
              : '<div class="card-big-ico">' + ico + '</div>';
            resHtml += '<div class="grid-card">' +
              '<div class="card-thumb ' + bgCls + '" onclick="sendAction({type:\\'project-asset\\',assetId:\\'' + escJs(a.id) + '\\',previewOnly:true})">' +
                thumb + '<span class="card-badge">' + esc(a.mediaType) + '</span>' +
              '</div>' +
              '<div class="card-body">' +
                '<div class="card-title">' + esc(a.displayName) + '</div>' +
                '<div class="card-acts">' +
                  '<button class="btn" onclick="sendAction({type:\\'project-asset\\',assetId:\\'' + escJs(a.id) + '\\',previewOnly:true})">👁</button>' +
                  '<button class="btn btn-gold" onclick="sendAction({type:\\'project-asset\\',assetId:\\'' + escJs(a.id) + '\\'})">▶ Proy.</button>' +
                '</div>' +
              '</div></div>';
          });
          resHtml += '</div>';
        } else {
          assets.forEach((a) => {
            const ico = a.mediaType === 'video' ? '🎬' : a.mediaType === 'audio' ? '🎵' : '🖼';
            resHtml += '<div class="list-item">' +
              (a.hasThumb ? '<img class="list-thumb" loading="lazy" src="' + thumbUrl(a.id) + '" alt="" />' : '') +
              '<div class="item-main"><div class="item-title">' + (a.hasThumb ? '' : ico + ' ') + esc(a.displayName) + '</div><div class="item-sub">' + esc(a.mediaType.toUpperCase()) + '</div></div>' +
              '<div class="item-acts">' +
                '<button class="btn btn-sm" onclick="sendAction({type:\\'project-asset\\',assetId:\\'' + escJs(a.id) + '\\',previewOnly:true})">👁</button>' +
                '<button class="btn btn-sm btn-gold" onclick="sendAction({type:\\'project-asset\\',assetId:\\'' + escJs(a.id) + '\\'})">▶</button>' +
              '</div></div>';
          });
        }
      }

      const existingResults = resultsOnly ? document.getElementById('medResults') : null;
      if (existingResults) {
        existingResults.innerHTML = resHtml;
        return;
      }

      body.innerHTML =
        '<div class="sticky-toolbar">' +
          '<div class="pill-row">' +
            pills.map((p) => '<button class="pill ' + (mediaState.kind === p.k ? 'active' : '') + '" onclick="mediaState.kind=\\'' + p.k + '\\';renderMediaTab(false)">' + p.label + ' <span class="pill-count">(' + p.n + ')</span></button>').join('') +
          '</div>' +
          '<div class="search-row">' +
            '<input class="input" id="medSearch" placeholder="Buscar en ' + esc(pills.find((x)=>x.k===mediaState.kind)?.label || 'Medios') + '..." value="' + esc(mediaState.q) + '" oninput="mediaState.q=this.value;debounceQuery(\\'med\\',()=>renderMediaTab(true))" />' +
            viewToggleHtml() +
          '</div>' +
        '</div>' +
        '<div id="medResults">' + resHtml + '</div>';
    }

    // 5) DEDICATED HONORS, CLUBS & TEMPLATES TAB (Matching Desktop — preserves search input!)
    async function renderHonorsTab(resultsOnly) {
      const body = document.getElementById('opTabBody');
      const params = new URLSearchParams({ tab: 'honors', section: honorsState.section, q: honorsState.q });
      const data = await apiFetch('/api/library?' + params.toString());
      if (!data) return;
      const c = data.counts || {};

      const pills = [
        { k: 'honores', label: '🇲🇽 Honores', n: c.honores || 0 },
        { k: 'aventureros', label: 'Aventureros', n: c.aventureros || 0 },
        { k: 'conquistadores', label: 'Conquistadores', n: c.conquistadores || 0 },
        { k: 'guias-mayores', label: 'Guías Mayores', n: c['guias-mayores'] || 0 },
        { k: 'ja-lj', label: 'JA / LJ', n: c['ja-lj'] || 0 },
        { k: 'plantillas', label: '🎨 Plantillas', n: c.plantillas || 0 },
        ...(data.customSections || []).map((cs) => ({ k: 'min:' + cs.id, label: cs.label, n: cs.count || 0 })),
        { k: 'all', label: 'Todos', n: c.all || 0 },
      ];

      let resHtml = '';
      const assets = data.assets || [];
      const tpls = data.templates || [];

      if (assets.length > 0) {
        if (viewMode === 'grid') {
          resHtml += '<div class="cards-grid">';
          assets.forEach((a) => {
            const ico = a.mediaType === 'video' ? '🎬' : a.mediaType === 'audio' ? '🎵' : '⚜';
            const thumb = a.hasThumb
              ? '<img loading="lazy" src="' + thumbUrl(a.id) + '" alt="" />'
              : '<div class="card-big-ico">' + ico + '</div>';
            resHtml += '<div class="grid-card">' +
              '<div class="card-thumb video-bg" onclick="sendAction({type:\\'project-asset\\',assetId:\\'' + escJs(a.id) + '\\',previewOnly:true})">' +
                thumb + '<span class="card-badge">' + esc(a.mediaType) + '</span>' +
              '</div>' +
              '<div class="card-body">' +
                '<div class="card-title">' + esc(a.displayName) + '</div>' +
                '<div class="card-acts">' +
                  '<button class="btn" onclick="sendAction({type:\\'project-asset\\',assetId:\\'' + escJs(a.id) + '\\',previewOnly:true})">👁</button>' +
                  '<button class="btn btn-gold" onclick="sendAction({type:\\'project-asset\\',assetId:\\'' + escJs(a.id) + '\\'})">▶ Proy.</button>' +
                '</div>' +
              '</div></div>';
          });
          resHtml += '</div>';
        } else {
          assets.forEach((a) => {
            resHtml += '<div class="list-item">' +
              (a.hasThumb ? '<img class="list-thumb" loading="lazy" src="' + thumbUrl(a.id) + '" alt="" />' : '') +
              '<div class="item-main"><div class="item-title">' + esc(a.displayName) + '</div><div class="item-sub">' + esc(a.category) + '</div></div>' +
              '<div class="item-acts">' +
                '<button class="btn btn-sm" onclick="sendAction({type:\\'project-asset\\',assetId:\\'' + escJs(a.id) + '\\',previewOnly:true})">👁</button>' +
                '<button class="btn btn-sm btn-gold" onclick="sendAction({type:\\'project-asset\\',assetId:\\'' + escJs(a.id) + '\\'})">▶</button>' +
              '</div></div>';
          });
        }
      }

      if (tpls.length > 0) {
        resHtml += '<div class="section-hdr">🎨 Plantillas e Ideales de Texto</div>';
        tpls.forEach((t) => {
          resHtml += '<div class="list-item">' +
            '<div class="item-main"><div class="item-title">' + esc(t.title) + '</div><div class="item-sub">' + esc(t.body.slice(0, 90)) + '</div></div>' +
            '<div class="item-acts">' +
              '<button class="btn btn-sm" onclick="sendAction({type:\\'project-template\\',templateId:\\'' + escJs(t.id) + '\\',previewOnly:true})">👁</button>' +
              '<button class="btn btn-sm btn-gold" onclick="sendAction({type:\\'project-template\\',templateId:\\'' + escJs(t.id) + '\\'})">▶</button>' +
            '</div></div>';
        });
      }

      if (assets.length === 0 && tpls.length === 0) {
        resHtml += '<div style="text-align:center;color:var(--muted);padding:24px;">Sin recursos cargados en esta sección.</div>';
      }

      const existingResults = resultsOnly ? document.getElementById('honResults') : null;
      if (existingResults) {
        existingResults.innerHTML = resHtml;
        return;
      }

      body.innerHTML =
        '<div class="sticky-toolbar">' +
          '<div class="pill-row">' +
            pills.map((p) => '<button class="pill ' + (honorsState.section === p.k ? 'active' : '') + '" onclick="honorsState.section=\\'' + p.k + '\\';renderHonorsTab(false)">' + p.label + ' <span class="pill-count">(' + p.n + ')</span></button>').join('') +
          '</div>' +
          '<div class="search-row">' +
            '<input class="input" id="honSearch" placeholder="Buscar bandera, biblia, voto, ley, club..." value="' + esc(honorsState.q) + '" oninput="honorsState.q=this.value;debounceQuery(\\'hon\\',()=>renderHonorsTab(true))" />' +
            viewToggleHtml() +
          '</div>' +
        '</div>' +
        '<div id="honResults">' + resHtml + '</div>';
    }

    // 6) PRESENTATIONS TAB (preserves search input!)
    async function renderPresentationsTab(query, resultsOnly) {
      const body = document.getElementById('opTabBody');
      const data = await apiFetch('/api/library?tab=presentations&q=' + encodeURIComponent(query));
      if (!data) return;

      let resHtml = '';
      const pdfs = data.pdfs || [];
      if (pdfs.length > 0) {
        resHtml += '<div class="section-hdr">PowerPoint / PDF</div>';
        pdfs.forEach((p) => {
          resHtml += '<div class="list-item">' +
            '<div class="item-main"><div class="item-title">📄 ' + esc(p.displayName) + '</div></div>' +
            '<div class="item-acts">' +
              '<button class="btn btn-sm btn-gold" onclick="sendAction({type:\\'project-pdf-page\\',assetId:\\'' + escJs(p.id) + '\\',pageNumber:1})">▶ Pág 1</button>' +
            '</div></div>';
        });
      }

      const slides = data.slides || [];
      if (slides.length > 0) {
        resHtml += '<div class="section-hdr">Diapositivas 16:9</div>';
        slides.forEach((s) => {
          resHtml += '<div class="list-item">' +
            '<div class="item-main"><div class="item-title">🖼 ' + esc(s.title) + '</div></div>' +
            '<div class="item-acts">' +
              '<button class="btn btn-sm" onclick="sendAction({type:\\'project-slide\\',slideId:\\'' + escJs(s.id) + '\\',previewOnly:true})">👁</button>' +
              '<button class="btn btn-sm btn-gold" onclick="sendAction({type:\\'project-slide\\',slideId:\\'' + escJs(s.id) + '\\'})">▶</button>' +
            '</div></div>';
        });
      }
      if (pdfs.length === 0 && slides.length === 0) {
        resHtml += '<div style="text-align:center;color:var(--muted);padding:24px;">Sin presentaciones disponibles.</div>';
      }

      const existingResults = resultsOnly ? document.getElementById('presResults') : null;
      if (existingResults) {
        existingResults.innerHTML = resHtml;
        return;
      }

      body.innerHTML =
        '<div class="sticky-toolbar">' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
            '<button class="btn" style="min-height:54px;font-size:15px;" onclick="sendAction({type:\\'presentation-step\\',direction:\\'prev\\'})">◀ Diapo Anterior</button>' +
            '<button class="btn btn-gold" style="min-height:54px;font-size:15px;" onclick="sendAction({type:\\'presentation-step\\',direction:\\'next\\'})">Siguiente Diapo ▶</button>' +
          '</div>' +
          '<div class="search-row"><input class="input" id="presSearch" placeholder="Buscar PowerPoint, PDF o diapositiva..." value="' + esc(query) + '" oninput="debounceQuery(\\'pres\\',()=>renderPresentationsTab(this.value,true))" /></div>' +
        '</div>' +
        '<div id="presResults">' + resHtml + '</div>';
    }

    init();
  </script>
</body>
</html>`;
}
