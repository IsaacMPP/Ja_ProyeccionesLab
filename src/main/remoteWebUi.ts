// =============================================================================
// JA PROYECCIONES LAB — Self-Contained Touch PWA for iPad / Tablet / Mobile
// Served locally over LAN Wi-Fi by RemoteControlServer (100% offline, zero CDN).
// Supports 2 modes: Operador (Cabina completa) & Predicador (Expositor seguro).
// =============================================================================

export function renderRemoteWebAppHtml(appVersion: string): string {
  const safeVersion = String(appVersion || '1.28.0').replace(/[<>&"']/g, '');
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
      --bg-card: #0d1f3c;
      --bg-card-2: #11284c;
      --border: rgba(148, 179, 226, 0.22);
      --text: #f3f7ff;
      --muted: #9db4d8;
      --gold: #ffd100;
      --blue: #1b75bc;
      --blue-hi: #2993e6;
      --live: #10b981;
      --warn: #f59e0b;
      --danger: #ef4444;
      --safe-top: env(safe-area-inset-top, 0px);
      --safe-bottom: env(safe-area-inset-bottom, 0px);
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

    /* Shared Buttons */
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      border: 1px solid var(--border); background: var(--bg-card-2); color: var(--text);
      border-radius: 12px; padding: 10px 14px; font-size: 14px; font-weight: 700;
      min-height: 44px; cursor: pointer; transition: transform .08s ease, background .15s ease, border-color .15s ease;
      user-select: none;
    }
    .btn:active { transform: scale(0.97); }
    .btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .btn-primary { background: linear-gradient(135deg, #2185d5, #155c99); border-color: #4aa9f2; color: #fff; }
    .btn-gold { background: linear-gradient(135deg, #ffd100, #e6b800); border-color: #ffe052; color: #061224; }
    .btn-live { background: linear-gradient(135deg, #10b981, #059669); border-color: #34d399; color: #042117; }
    .btn-warn { background: rgba(245, 158, 11, 0.22); border-color: var(--warn); color: #fde68a; }
    .btn-danger { background: rgba(239, 68, 68, 0.22); border-color: var(--danger); color: #fecaca; }
    .btn-active { background: rgba(41, 147, 230, 0.28); border-color: var(--blue-hi); color: #e0f2fe; }
    .btn-sm { min-height: 36px; padding: 6px 10px; font-size: 12.5px; border-radius: 9px; }

    /* Login View */
    #loginView {
      height: 100%; overflow-y: auto; display: flex; flex-direction: column;
      align-items: center; justify-content: center; padding: calc(20px + var(--safe-top)) 16px calc(24px + var(--safe-bottom));
      background: radial-gradient(circle at 50% 0%, #102a54 0%, #061224 68%);
    }
    .login-card {
      width: 100%; max-width: 440px; background: rgba(13, 31, 60, 0.94);
      border: 1px solid rgba(255, 209, 0, 0.35); border-radius: 20px; padding: 22px 18px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
    }
    .brand-head { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
    .brand-head img { width: 46px; height: 46px; border-radius: 12px; object-fit: contain; background: #091933; padding: 4px; border: 1px solid rgba(255,209,0,.45); }
    .brand-title { font-size: 18px; font-weight: 800; line-height: 1.15; }
    .brand-sub { font-size: 12px; color: var(--gold); font-weight: 600; margin-top: 2px; }
    .mode-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 16px; }
    .mode-card {
      text-align: left; padding: 12px; border-radius: 14px; border: 2px solid var(--border);
      background: #0a1830; cursor: pointer; transition: border-color .15s, background .15s;
    }
    .mode-card.selected { border-color: var(--gold); background: rgba(255, 209, 0, 0.11); }
    .mode-card .m-ico { font-size: 22px; margin-bottom: 4px; }
    .mode-card .m-name { font-size: 14px; font-weight: 800; }
    .mode-card .m-desc { font-size: 11.5px; color: var(--muted); margin-top: 3px; line-height: 1.3; }
    .pin-display {
      display: flex; justify-content: center; gap: 12px; margin: 12px 0 14px;
    }
    .pin-dot {
      width: 44px; height: 50px; border-radius: 12px; border: 1.5px solid var(--border);
      background: #071326; display: flex; align-items: center; justify-content: center;
      font-size: 24px; font-weight: 800; color: var(--gold);
    }
    .pin-dot.filled { border-color: var(--gold); background: rgba(255, 209, 0, 0.1); }
    .keypad { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 12px; }
    .key-btn { min-height: 52px; font-size: 20px; font-weight: 800; border-radius: 13px; }
    .err-msg { color: #fca5a5; font-size: 13px; text-align: center; min-height: 20px; margin-bottom: 8px; font-weight: 600; }

    /* App Shell */
    .shell {
      height: 100%; display: flex; flex-direction: column; overflow: hidden;
      padding-top: var(--safe-top); padding-bottom: var(--safe-bottom);
    }
    .topbar {
      flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding: 8px 12px; background: #091830; border-bottom: 1px solid var(--border);
    }
    .conn-pill {
      display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px;
      font-size: 12px; font-weight: 700; background: rgba(16,185,129,.16); color: #6ee7b7; border: 1px solid rgba(16,185,129,.4);
    }
    .conn-pill.offline { background: rgba(239,68,68,.18); color: #fca5a5; border-color: rgba(239,68,68,.45); }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; }

    /* Preacher Mode */
    .preacher-body {
      flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px;
      padding: 14px; overflow-y: auto; max-width: 980px; width: 100%; margin: 0 auto;
    }
    .stage-card {
      background: var(--bg-card); border: 1.5px solid rgba(16, 185, 129, 0.55); border-radius: 18px;
      padding: 16px; display: flex; flex-direction: column; gap: 8px;
    }
    .stage-card.is-black { border-color: var(--danger); }
    .stage-card.is-frozen { border-color: var(--gold); }
    .stage-label { font-size: 12px; font-weight: 800; letter-spacing: .06em; color: var(--live); text-transform: uppercase; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .stage-title { font-size: clamp(20px, 4vw, 30px); font-weight: 800; line-height: 1.2; }
    .stage-text {
      font-size: clamp(16px, 2.8vw, 22px); line-height: 1.45; color: #dbeafe;
      background: rgba(6, 18, 36, 0.55); padding: 12px 14px; border-radius: 12px;
      max-height: 30vh; overflow-y: auto;
    }
    .next-card {
      background: rgba(13, 31, 60, 0.72); border: 1px solid var(--border); border-radius: 14px;
      padding: 10px 14px; font-size: 13.5px; color: var(--muted);
    }
    .next-card strong { color: var(--gold); }
    .preacher-controls {
      margin-top: auto; display: grid; grid-template-columns: 1fr 1.35fr; gap: 12px; padding-top: 6px;
    }
    .giant-btn {
      min-height: clamp(86px, 16vh, 130px); font-size: clamp(18px, 3.5vw, 24px);
      border-radius: 18px; font-weight: 900; letter-spacing: .02em;
    }

    /* Operator Mode */
    .op-status-strip {
      flex-shrink: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px;
      padding: 8px 12px; background: #08152b; border-bottom: 1px solid var(--border);
    }
    .mini-mon {
      background: var(--bg-card); border-radius: 11px; padding: 7px 10px;
      border: 1px solid var(--border); min-width: 0;
    }
    .mini-mon.live { border-color: rgba(16, 185, 129, 0.65); }
    .mini-mon.prev { border-color: rgba(255, 209, 0, 0.5); }
    .mini-mon-k { font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); display: flex; justify-content: space-between; }
    .mini-mon-v { font-size: 13px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }

    .freeze-banner {
      flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
      padding: 7px 12px; background: rgba(245, 158, 11, 0.18); border-bottom: 1px solid rgba(250, 204, 21, 0.6);
      font-size: 12.5px; font-weight: 700; color: #fde68a;
    }
    .lock-banner {
      flex-shrink: 0; padding: 6px 12px; background: rgba(239, 68, 68, 0.22);
      border-bottom: 1px solid rgba(239, 68, 68, 0.55); color: #fecaca; font-size: 12px; font-weight: 700; text-align: center;
    }

    .switcher-bar {
      flex-shrink: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;
      padding: 8px 10px; background: #091830; border-bottom: 1px solid var(--border);
    }
    @media (min-width: 720px) {
      .switcher-bar { grid-template-columns: repeat(7, 1fr); }
    }
    .sw-btn { min-height: 42px; padding: 6px 6px; font-size: 12px; border-radius: 10px; }

    .transport-bar {
      flex-shrink: 0; display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
      padding: 6px 10px; background: #071326; border-bottom: 1px solid var(--border);
    }
    .time-txt { font-family: ui-monospace, monospace; font-size: 11.5px; color: var(--muted); white-space: nowrap; }
    .slider { flex: 1; min-width: 80px; accent-color: var(--gold); }

    .solo-bar {
      flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; gap: 6px;
      padding: 5px 10px; background: rgba(27, 117, 188, 0.18); border-bottom: 1px solid rgba(41, 147, 230, 0.45);
      font-size: 12px;
    }

    .op-content {
      flex: 1; min-height: 0; overflow-y: auto; padding: 10px 12px 18px;
      -webkit-overflow-scrolling: touch;
    }
    .search-row { display: flex; gap: 6px; margin-bottom: 10px; position: sticky; top: 0; z-index: 5; background: var(--bg); padding-bottom: 4px; }
    .input {
      flex: 1; min-width: 0; background: #0b1c36; border: 1px solid var(--border); color: var(--text);
      border-radius: 11px; padding: 10px 12px; font-size: 14px; outline: none;
    }
    .input:focus { border-color: var(--gold); }
    .select {
      background: #0b1c36; border: 1px solid var(--border); color: var(--text);
      border-radius: 10px; padding: 8px 10px; font-size: 13px; min-height: 40px;
    }

    .list-item {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding: 10px 12px; margin-bottom: 7px; border-radius: 12px;
      background: var(--bg-card); border: 1px solid var(--border);
    }
    .list-item.is-live { border-color: var(--live); background: rgba(16, 185, 129, 0.12); }
    .item-main { min-width: 0; flex: 1; }
    .item-title { font-size: 14px; font-weight: 700; line-height: 1.25; word-break: break-word; }
    .item-sub { font-size: 12px; color: var(--muted); margin-top: 2px; line-height: 1.3; }
    .item-acts { display: flex; gap: 6px; flex-shrink: 0; }
    .section-hdr { font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: .06em; color: var(--gold); margin: 10px 0 6px; }

    .tabbar {
      flex-shrink: 0; display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px;
      padding: 6px 6px calc(6px + var(--safe-bottom)); background: #091830; border-top: 1px solid var(--border);
    }
    .tab-btn {
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
      border: 1px solid transparent; background: transparent; color: var(--muted);
      border-radius: 10px; padding: 6px 2px; font-size: 10.5px; font-weight: 700; cursor: pointer;
    }
    .tab-btn .ti { font-size: 18px; line-height: 1; }
    .tab-btn.active { background: rgba(255, 209, 0, 0.14); border-color: rgba(255, 209, 0, 0.45); color: var(--gold); }

    .modal-bg {
      position: fixed; inset: 0; z-index: 90; background: rgba(3, 9, 20, 0.85);
      display: flex; align-items: center; justify-content: center; padding: 16px;
    }
    .modal-box {
      width: 100%; max-width: 680px; background: var(--bg-card); border: 1px solid var(--gold);
      border-radius: 16px; padding: 14px; display: flex; flex-direction: column; gap: 10px;
    }
    .modal-box img { width: 100%; aspect-ratio: 16/9; object-fit: contain; background: #000; border-radius: 10px; }

    #toast {
      position: fixed; left: 50%; bottom: calc(74px + var(--safe-bottom)); transform: translateX(-50%);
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
          <div class="m-desc">Control total: Biblia, Himnario, Medios, Audio y Switcher.</div>
        </button>
        <button id="modePrBtn" class="mode-card" type="button" onclick="selectMode('preacher')">
          <div class="m-ico">🎤</div>
          <div class="m-name">Predicador</div>
          <div class="m-desc">Botones grandes Anterior / Siguiente para diapositivas y citas.</div>
        </button>
      </div>

      <div id="pinSection">
        <div style="text-align:center;font-size:12.5px;color:var(--muted);font-weight:600;">Ingresa el PIN de seguridad (4 dígitos)</div>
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
      <button class="btn btn-gold" style="width:100%;min-height:48px;font-size:15px;" type="button" onclick="doLogin()">
        Conectar a cabina →
      </button>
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
        <span class="time-txt" id="prClock" style="font-size:13px;font-weight:700;color:var(--gold);">00:00</span>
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

  <!-- 3) OPERATOR MODE -->
  <div id="operatorView" class="shell hidden">
    <div class="topbar">
      <div style="display:flex;align-items:center;gap:8px;min-width:0;">
        <span class="conn-pill" id="opConn"><span class="dot"></span>En línea</span>
        <strong style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">🎛 Cabina JA</strong>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <button class="btn btn-sm" type="button" onclick="openLiveFrameModal()">📷 Ver</button>
        <button class="btn btn-sm" type="button" onclick="logoutToLogin()">⇄ Modo</button>
      </div>
    </div>

    <div id="opLockBanner" class="lock-banner hidden">🔒 Salidas bloqueadas desde la PC principal</div>

    <div id="opFreezeBanner" class="freeze-banner hidden">
      <span>❄ Público congelado: <span id="opFreezeLabel"></span></span>
      <div style="display:flex;gap:6px;">
        <button class="btn btn-sm" id="opFreezeMuteBtn" type="button" onclick="sendAction({type:'set-mute'})">🔊 Audio ON</button>
        <button class="btn btn-sm btn-gold" type="button" onclick="sendAction({type:'toggle-freeze',force:false})">Descongelar</button>
      </div>
    </div>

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

    <div class="switcher-bar">
      <button class="btn btn-primary sw-btn" type="button" onclick="sendAction({type:'project-preview'})">▶ Proyectar</button>
      <button class="btn sw-btn" id="swBlack" type="button" onclick="sendAction({type:'toggle-black'})">🖥 Negro</button>
      <button class="btn sw-btn" id="swLogo" type="button" onclick="sendAction({type:'toggle-logo'})">✦ Logo JA</button>
      <button class="btn sw-btn" id="swText" type="button" onclick="sendAction({type:'clear-text'})">T Sin texto</button>
      <button class="btn sw-btn" id="swFreeze" type="button" onclick="sendAction({type:'toggle-freeze'})">❄ Congelar</button>
      <button class="btn sw-btn" id="swTrans" type="button" onclick="toggleTransition()">◐ Fundido</button>
      <button class="btn btn-danger sw-btn" type="button" onclick="sendAction({type:'clear-program'})">✕ Limpiar</button>
    </div>

    <div id="opTransport" class="transport-bar hidden">
      <button class="btn btn-sm" id="trPlay" type="button" onclick="togglePlaySession()">▶</button>
      <button class="btn btn-sm" type="button" onclick="sendAction({type:'session-cmd',action:'stop'})">⏹</button>
      <span class="time-txt" id="trTime">00:00 / 00:00</span>
      <input class="slider" id="trSeek" type="range" min="0" max="100" value="0" onchange="seekSession(this.value)" />
      <button class="btn btn-sm" id="trMute" type="button" onclick="sendAction({type:'set-mute'})">🔊</button>
    </div>

    <div id="opSoloBar" class="solo-bar hidden">
      <div style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
        ♫ <strong>Solo audio:</strong> <span id="soloTitle"></span>
      </div>
      <div style="display:flex;gap:5px;flex-shrink:0;">
        <button class="btn btn-sm" id="soloPlayBtn" type="button" onclick="toggleSoloAudio()">⏸</button>
        <button class="btn btn-sm" id="soloMuteBtn" type="button" onclick="toggleSoloMute()">🔊</button>
        <button class="btn btn-sm btn-danger" type="button" onclick="sendAction({type:'solo-audio-cmd',action:'stop'})">⏹</button>
      </div>
    </div>

    <div class="op-content" id="opTabBody"></div>

    <nav class="tabbar">
      <button class="tab-btn active" data-tab="programs" onclick="switchTab('programs')"><span class="ti">📋</span>Programa</button>
      <button class="tab-btn" data-tab="bibles" onclick="switchTab('bibles')"><span class="ti">📖</span>Biblia</button>
      <button class="tab-btn" data-tab="hymnal" onclick="switchTab('hymnal')"><span class="ti">🎵</span>Himnario</button>
      <button class="tab-btn" data-tab="presentations" onclick="switchTab('presentations')"><span class="ti">📊</span>Diapos</button>
      <button class="tab-btn" data-tab="media" onclick="switchTab('media')"><span class="ti">🎬</span>Medios</button>
    </nav>
  </div>

  <!-- Live Frame Snapshot Modal -->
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

    let selectedMode = localStorage.getItem(LS_MODE) || 'operator';
    let pinValue = '';
    let pinRequired = true;
    let authToken = localStorage.getItem(LS_TOKEN) || '';
    let liveState = null;
    let evtSource = null;
    let currentTab = 'programs';
    let hymnalSub = 'hymnal';
    let bibleState = { versionId: '', book: '', chapter: 1, query: '' };
    let searchTimers = {};

    function esc(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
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
      toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
    }

    function selectMode(m) {
      selectedMode = m;
      document.getElementById('modeOpBtn').classList.toggle('selected', m === 'operator');
      document.getElementById('modePrBtn').classList.toggle('selected', m === 'preacher');
    }
    function renderPinDots() {
      const dots = document.querySelectorAll('#pinDisplay .pin-dot');
      dots.forEach((d, i) => {
        d.textContent = i < pinValue.length ? '●' : '';
        d.classList.toggle('filled', i < pinValue.length);
      });
    }
    function tapKey(k) {
      if (pinValue.length >= 6) return;
      pinValue += k;
      renderPinDots();
      if (pinValue.length === 4) { doLogin(); }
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
        document.getElementById('pinSection').classList.toggle('hidden', !pinRequired);

        // Try auto-reconnect if we already have a valid token or PIN is disabled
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
      } catch (e) {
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
        showToast('Sesión expirada. Ingresa el PIN nuevamente.');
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
      const prLock = document.getElementById('prLockBanner');
      prLock.classList.toggle('hidden', !st.outputsLocked);
      const prCard = document.getElementById('prStageCard');
      prCard.classList.toggle('is-black', !!(out && out.isBlack));
      prCard.classList.toggle('is-frozen', !!(out && out.isFrozen));

      const prBadge = document.getElementById('prStageBadge');
      prBadge.textContent = out && out.isBlack ? '🖥 PANTALLA NEGRA' : out && out.isFrozen ? '❄ PANTALLA CONGELADA' : '● EN VIVO';
      const prPage = document.getElementById('prPageBadge');
      prPage.textContent = sc && sc.pdfPage ? ('Pág. ' + sc.pdfPage.pageNumber + (sc.pdfPage.totalPages ? ' / ' + sc.pdfPage.totalPages : '')) : (sc && sc.bibleRef ? sc.bibleRef : '');

      document.getElementById('prTitle').textContent = sc ? sc.label : 'Fondo / Sin contenido activo';
      const prText = document.getElementById('prText');
      const bodyText = sc ? (sc.bibleText || sc.manualBody || '') : '';
      if (bodyText) {
        prText.textContent = bodyText;
        prText.classList.remove('hidden');
      } else {
        prText.classList.add('hidden');
      }
      document.getElementById('prNextTitle').textContent = st.nextCue ? (st.nextCue.title + ' (' + st.nextCue.blockTitle + ')') : 'Sin siguiente elemento en programa';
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
        fm.textContent = out.muted ? '🔇 Muteado' : '🔊 Audio ON';
        fm.classList.toggle('btn-danger', !!out.muted);
      }

      document.getElementById('swBlack').classList.toggle('btn-danger', !!(out && out.isBlack));
      document.getElementById('swLogo').classList.toggle('btn-active', !!(out && out.showLogoOverlay));
      document.getElementById('swText').classList.toggle('btn-warn', !!(out && out.textCleared));
      const swFrz = document.getElementById('swFreeze');
      swFrz.classList.toggle('btn-warn', !!(out && out.isFrozen));
      swFrz.textContent = out && out.isFrozen ? '❄ Descong.' : '❄ Congelar';
      document.getElementById('swTrans').textContent = st.transitionMs > 0 ? '◐ Fundido' : '✂ Corte';

      // Playback bar
      const tr = document.getElementById('opTransport');
      if (st.session) {
        tr.classList.remove('hidden');
        document.getElementById('trPlay').textContent = st.session.playing ? '⏸' : '▶';
        document.getElementById('trTime').textContent = fmtTime(st.session.currentTime) + ' / ' + fmtTime(st.session.duration);
        const seek = document.getElementById('trSeek');
        seek.max = Math.max(1, Math.floor(st.session.duration || 1));
        seek.value = Math.min(seek.max, Math.floor(st.session.currentTime || 0));
        const tm = document.getElementById('trMute');
        tm.textContent = out && out.muted ? '🔇' : '🔊';
        tm.classList.toggle('btn-danger', !!(out && out.muted));
      } else {
        tr.classList.add('hidden');
      }

      // Solo Audio bar
      const sb = document.getElementById('opSoloBar');
      if (st.soloAudio && (st.soloAudio.playing || st.soloAudio.title)) {
        sb.classList.remove('hidden');
        document.getElementById('soloTitle').textContent = st.soloAudio.title || 'Audio en curso';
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
    function seekSession(val) {
      sendAction({ type: 'session-cmd', action: 'seek', value: Number(val) });
    }
    function toggleSoloAudio() {
      const playing = liveState && liveState.soloAudio && liveState.soloAudio.playing;
      sendAction({ type: 'solo-audio-cmd', action: playing ? 'pause' : 'play' });
    }
    function toggleSoloMute() {
      const muted = liveState && liveState.soloAudio && liveState.soloAudio.muted;
      sendAction({ type: 'solo-audio-cmd', action: 'mute', muted: !muted });
    }

    // Live frame preview modal
    function openLiveFrameModal() {
      document.getElementById('frameModal').classList.remove('hidden');
      refreshLiveFrame();
    }
    function closeLiveFrameModal() {
      document.getElementById('frameModal').classList.add('hidden');
    }
    async function refreshLiveFrame() {
      const data = await apiFetch('/api/live-frame');
      const img = document.getElementById('frameImg');
      const empty = document.getElementById('frameEmpty');
      if (data && data.image) {
        img.src = data.image;
        img.classList.remove('hidden');
        empty.classList.add('hidden');
      } else {
        img.classList.add('hidden');
        empty.classList.remove('hidden');
      }
    }

    // Swipe gesture in Preacher mode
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
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          sendAction({ type: 'smart-step', direction: dx < 0 ? 'next' : 'prev' });
        }
      }, { passive: true });
    }

    // Operator Tabs
    function switchTab(tab) {
      currentTab = tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
      loadTab(tab);
    }

    function debounceQuery(key, fn) {
      clearTimeout(searchTimers[key]);
      searchTimers[key] = setTimeout(fn, 240);
    }

    async function loadTab(tab) {
      const body = document.getElementById('opTabBody');
      body.innerHTML = '<div style="text-align:center;color:var(--muted);padding:24px;">Cargando...</div>';

      if (tab === 'programs') {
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
                '<button class="btn btn-sm" onclick="sendAction({type:\\'project-cue\\',programId:\\'' + esc(active.id) + '\\',blockId:\\'' + esc(blk.id) + '\\',cueId:\\'' + esc(c.id) + '\\',previewOnly:true})">👁</button>' +
                '<button class="btn btn-sm btn-gold" onclick="sendAction({type:\\'project-cue\\',programId:\\'' + esc(active.id) + '\\',blockId:\\'' + esc(blk.id) + '\\',cueId:\\'' + esc(c.id) + '\\'})">▶</button>' +
              '</div></div>';
          });
        });
        body.innerHTML = html;
        return;
      }

      if (tab === 'bibles') {
        await renderBibleTab();
        return;
      }

      if (tab === 'hymnal') {
        await renderHymnalTab('');
        return;
      }

      if (tab === 'presentations') {
        await renderPresentationsTab('');
        return;
      }

      if (tab === 'media') {
        await renderMediaTab('');
        return;
      }
    }

    async function renderBibleTab() {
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

      let html = '<div class="search-row">' +
        '<input class="input" id="bibSearchInput" placeholder="Buscar cita (ej. Juan 3:15-18) o palabra..." value="' + esc(bibleState.query) + '" oninput="onBibleSearch(this.value)" />' +
        (bibleState.query ? '<button class="btn btn-sm" onclick="clearBibleSearch()">✕</button>' : '') +
        '</div>';

      if (!bibleState.query) {
        html += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">' +
          '<select class="select" style="flex:1;min-width:95px;" onchange="onBibleVersion(this.value)">' +
          versions.map((v) => '<option value="' + esc(v.id) + '" ' + (v.id === bibleState.versionId ? 'selected' : '') + '>' + esc(v.abbreviation || v.name) + '</option>').join('') +
          '</select>' +
          '<select class="select" style="flex:1.5;min-width:130px;" onchange="onBibleBook(this.value)">' +
          (data.books || []).map((b) => '<option value="' + esc(b) + '" ' + (b === bibleState.book ? 'selected' : '') + '>' + esc(b) + '</option>').join('') +
          '</select>' +
          '<select class="select" style="width:82px;" onchange="onBibleChapter(this.value)">' +
          (data.chapters || []).map((c) => '<option value="' + c + '" ' + (c === bibleState.chapter ? 'selected' : '') + '>Cap ' + c + '</option>').join('') +
          '</select></div>';
      } else if ((data.verses || []).length > 1) {
        const vs = data.verses;
        const sameChap = vs.every((v) => v.book === vs[0].book && v.chapter === vs[0].chapter);
        if (sameChap) {
          const minV = Math.min(...vs.map((v) => v.verse));
          const maxV = Math.max(...vs.map((v) => v.verse));
          html += '<button class="btn btn-gold" style="width:100%;margin-bottom:10px;" onclick="projectBible(\\'' + esc(vs[0].book) + '\\',' + vs[0].chapter + ',' + minV + ',' + maxV + ',false)">▶ Proyectar rango (' + esc(vs[0].book) + ' ' + vs[0].chapter + ':' + minV + '-' + maxV + ')</button>';
        }
      }

      const verses = data.verses || [];
      if (verses.length === 0) {
        html += '<div style="text-align:center;color:var(--muted);padding:20px;">Sin versículos encontrados.</div>';
      } else {
        verses.forEach((v) => {
          html += '<div class="list-item">' +
            '<div class="item-main"><div class="item-title" style="color:var(--gold);">' + esc(v.book) + ' ' + v.chapter + ':' + v.verse + '</div>' +
            '<div class="item-sub" style="color:var(--text);">' + esc(v.text) + '</div></div>' +
            '<div class="item-acts">' +
              '<button class="btn btn-sm" onclick="projectBible(\\'' + esc(v.book) + '\\',' + v.chapter + ',' + v.verse + ',' + v.verse + ',true)">👁</button>' +
              '<button class="btn btn-sm btn-gold" onclick="projectBible(\\'' + esc(v.book) + '\\',' + v.chapter + ',' + v.verse + ',' + v.verse + ',false)">▶</button>' +
            '</div></div>';
        });
      }
      body.innerHTML = html;
      if (bibleState.query) {
        const inp = document.getElementById('bibSearchInput');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
    }

    function onBibleSearch(val) {
      bibleState.query = val;
      debounceQuery('bible', () => renderBibleTab());
    }
    function clearBibleSearch() { bibleState.query = ''; renderBibleTab(); }
    function onBibleVersion(v) { bibleState.versionId = v; bibleState.book = ''; bibleState.chapter = 1; renderBibleTab(); }
    function onBibleBook(b) { bibleState.book = b; bibleState.chapter = 1; renderBibleTab(); }
    function onBibleChapter(c) { bibleState.chapter = Number(c); renderBibleTab(); }
    function projectBible(book, chapter, vStart, vEnd, previewOnly) {
      sendAction({ type: 'project-bible', versionId: bibleState.versionId, book, chapter, verseStart: vStart, verseEnd: vEnd, previewOnly });
    }

    async function renderHymnalTab(query) {
      const body = document.getElementById('opTabBody');
      const data = await apiFetch('/api/library?tab=' + hymnalSub + '&q=' + encodeURIComponent(query));
      if (!data) return;
      let html = '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
        '<button class="btn btn-sm ' + (hymnalSub === 'hymnal' ? 'btn-gold' : '') + '" style="flex:1;" onclick="hymnalSub=\\'hymnal\\';renderHymnalTab(\\'\\')">🎵 Himnario</button>' +
        '<button class="btn btn-sm ' + (hymnalSub === 'cantos' ? 'btn-gold' : '') + '" style="flex:1;" onclick="hymnalSub=\\'cantos\\';renderHymnalTab(\\'\\')">🎶 Cantos JA</button>' +
        '</div>' +
        '<div class="search-row"><input class="input" id="hymSearch" placeholder="Número (001, 412) o título..." value="' + esc(query) + '" oninput="debounceQuery(\\'hym\\',()=>renderHymnalTab(this.value))" /></div>';

      const items = data.items || [];
      if (items.length === 0) {
        html += '<div style="text-align:center;color:var(--muted);padding:20px;">Sin resultados en esta colección.</div>';
      } else {
        items.forEach((it) => {
          const num = it.hymnNumber != null ? String(it.hymnNumber).padStart(3, '0') + ' · ' : '';
          const col = hymnalSub === 'cantos' ? 'cantos' : 'himnario';
          html += '<div class="list-item">' +
            '<div class="item-main"><div class="item-title">' + esc(num + it.title) + '</div></div>' +
            '<div class="item-acts">' +
              '<button class="btn btn-sm" onclick="sendAction({type:\\'project-hymnal\\',collectionId:\\'' + col + '\\',itemId:\\'' + esc(it.id) + '\\',audioOnly:true})">♫ Audio</button>' +
              '<button class="btn btn-sm btn-gold" onclick="sendAction({type:\\'project-hymnal\\',collectionId:\\'' + col + '\\',itemId:\\'' + esc(it.id) + '\\'})">▶</button>' +
            '</div></div>';
        });
      }
      body.innerHTML = html;
      if (query) {
        const inp = document.getElementById('hymSearch');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
    }

    async function renderPresentationsTab(query) {
      const body = document.getElementById('opTabBody');
      const data = await apiFetch('/api/library?tab=presentations&q=' + encodeURIComponent(query));
      if (!data) return;

      let html = '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">' +
        '<button class="btn" style="min-height:58px;font-size:16px;" onclick="sendAction({type:\\'presentation-step\\',direction:\\'prev\\'})">◀ Diapo Anterior</button>' +
        '<button class="btn btn-gold" style="min-height:58px;font-size:16px;" onclick="sendAction({type:\\'presentation-step\\',direction:\\'next\\'})">Siguiente Diapo ▶</button>' +
        '</div>' +
        '<div class="search-row"><input class="input" id="presSearch" placeholder="Buscar PowerPoint, PDF o diapositiva..." value="' + esc(query) + '" oninput="debounceQuery(\\'pres\\',()=>renderPresentationsTab(this.value))" /></div>';

      const pdfs = data.pdfs || [];
      if (pdfs.length > 0) {
        html += '<div class="section-hdr">PowerPoint / PDF</div>';
        pdfs.forEach((p) => {
          html += '<div class="list-item">' +
            '<div class="item-main"><div class="item-title">' + esc(p.displayName) + '</div>' +
            (p.pageCount ? '<div class="item-sub">' + p.pageCount + ' páginas</div>' : '') + '</div>' +
            '<div class="item-acts">' +
              '<button class="btn btn-sm btn-gold" onclick="sendAction({type:\\'project-pdf-page\\',assetId:\\'' + esc(p.id) + '\\',pageNumber:1})">▶ Pág 1</button>' +
            '</div></div>';
        });
      }

      const slides = data.slides || [];
      if (slides.length > 0) {
        html += '<div class="section-hdr">Diapositivas 16:9</div>';
        slides.forEach((s) => {
          html += '<div class="list-item">' +
            '<div class="item-main"><div class="item-title">' + esc(s.title) + '</div></div>' +
            '<div class="item-acts">' +
              '<button class="btn btn-sm" onclick="sendAction({type:\\'project-slide\\',slideId:\\'' + esc(s.id) + '\\',previewOnly:true})">👁</button>' +
              '<button class="btn btn-sm btn-gold" onclick="sendAction({type:\\'project-slide\\',slideId:\\'' + esc(s.id) + '\\'})">▶</button>' +
            '</div></div>';
        });
      }
      if (pdfs.length === 0 && slides.length === 0) {
        html += '<div style="text-align:center;color:var(--muted);padding:20px;">Sin presentaciones disponibles.</div>';
      }
      body.innerHTML = html;
    }

    async function renderMediaTab(query) {
      const body = document.getElementById('opTabBody');
      const data = await apiFetch('/api/library?tab=media&q=' + encodeURIComponent(query));
      if (!data) return;

      let html = '<div class="search-row"><input class="input" id="medSearch" placeholder="Buscar video, imagen, fondo o YouTube..." value="' + esc(query) + '" oninput="debounceQuery(\\'med\\',()=>renderMediaTab(this.value))" /></div>';

      const yt = data.youtube || [];
      if (yt.length > 0) {
        html += '<div class="section-hdr">▶ YouTube guardados</div>';
        yt.forEach((v) => {
          html += '<div class="list-item">' +
            '<div class="item-main"><div class="item-title">' + esc(v.title) + '</div></div>' +
            '<div class="item-acts">' +
              '<button class="btn btn-sm" onclick="sendAction({type:\\'project-youtube\\',videoId:\\'' + esc(v.videoId) + '\\',audioOnly:true})">♫ Audio</button>' +
              '<button class="btn btn-sm btn-gold" onclick="sendAction({type:\\'project-youtube\\',videoId:\\'' + esc(v.videoId) + '\\'})">▶</button>' +
            '</div></div>';
        });
      }

      const assets = data.assets || [];
      if (assets.length > 0) {
        html += '<div class="section-hdr">🎬 Multimedia y Fondos</div>';
        assets.forEach((a) => {
          const ico = a.mediaType === 'video' ? '🎬' : a.mediaType === 'audio' ? '🎵' : '🖼';
          html += '<div class="list-item">' +
            '<div class="item-main"><div class="item-title">' + ico + ' ' + esc(a.displayName) + '</div><div class="item-sub">' + esc(a.mediaType.toUpperCase()) + '</div></div>' +
            '<div class="item-acts">' +
              '<button class="btn btn-sm" onclick="sendAction({type:\\'project-asset\\',assetId:\\'' + esc(a.id) + '\\',previewOnly:true})">👁</button>' +
              '<button class="btn btn-sm btn-gold" onclick="sendAction({type:\\'project-asset\\',assetId:\\'' + esc(a.id) + '\\'})">▶</button>' +
            '</div></div>';
        });
      }

      if (yt.length === 0 && assets.length === 0) {
        html += '<div style="text-align:center;color:var(--muted);padding:20px;">Sin archivos multimedia disponibles.</div>';
      }
      body.innerHTML = html;
      if (query) {
        const inp = document.getElementById('medSearch');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
    }

    init();
  </script>
</body>
</html>`;
}
