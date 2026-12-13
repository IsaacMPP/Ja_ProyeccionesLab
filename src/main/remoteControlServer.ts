// =============================================================================
// JA PROYECCIONES LAB — Local Wi-Fi Web Remote Control Server (iPad / Tablet / Mobile)
// Pure Node.js HTTP + Server-Sent Events (SSE) + Offline QR SVG generation.
// Zero internet required, zero mobile app install needed, 100% isolated to local LAN.
// =============================================================================

import http from 'node:http';
import os from 'node:os';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import type {
  Asset,
  BibleStyleConfig,
  BibleVerse,
  Cue,
  HymnalCollectionId,
  LiveState,
  OutputState,
  Program,
  RemoteControlClientInfo,
  RemoteControlMode,
  RemoteControlStatus,
  ScenePayload,
} from '../shared/types';
import { DEFAULT_BIBLE_STYLE } from '../shared/utils';
import { getVisibleMinistries, normalizeMinistryId } from '../shared/ministries';
import type { JaProyeccionesDatabase } from './database';
import type { OutputRouter } from './outputRouter';
import { renderRemoteWebAppHtml } from './remoteWebUi';

export interface RemoteServerDeps {
  db: JaProyeccionesDatabase;
  router: OutputRouter;
  appVersion: string;
  getIconPngPath: () => string | null;
  captureOutputFrame: (outputId: string) => Promise<string | null>;
  /** Optional base64 data-URL capture for mobile browser /api/live-frame when freeze uses ja-media:// */
  captureLiveFrameDataUrl?: (outputId: string) => Promise<string | null>;
  onStatusChanged?: (status: RemoteControlStatus) => void;
}

interface ConnectedSseClient {
  id: string;
  mode: RemoteControlMode;
  deviceLabel: string;
  connectedAt: string;
  res: http.ServerResponse;
}

interface AuthSession {
  token: string;
  mode: RemoteControlMode;
  createdAt: number;
}

const MAX_BODY_BYTES = 128 * 1024; // 128 KB max JSON payload

function detectDeviceLabel(userAgent: string): string {
  const ua = userAgent || '';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/Macintosh/i.test(ua) && /Safari/i.test(ua)) return 'iPad / Mac';
  if (/Android/i.test(ua)) {
    return /Mobile/i.test(ua) ? 'Android (Celular)' : 'Android (Tablet)';
  }
  if (/Windows/i.test(ua)) return 'Navegador Windows';
  if (/Linux/i.test(ua)) return 'Navegador Linux';
  return 'Dispositivo Web';
}

/**
 * Discovers local IPv4 LAN addresses, prioritizing Wi-Fi / Ethernet over virtual
 * adapters (WSL, Hyper-V, Docker, VirtualBox, VPN) so the QR points to the right LAN IP!
 */
export function discoverLanIpv4Addresses(): string[] {
  const nets = os.networkInterfaces();
  const scored: { ip: string; score: number }[] = [];

  for (const [ifaceName, addrs] of Object.entries(nets)) {
    if (!addrs) continue;
    const lower = ifaceName.toLowerCase();
    const isVirtual =
      lower.includes('vethernet') ||
      lower.includes('wsl') ||
      lower.includes('hyper-v') ||
      lower.includes('docker') ||
      lower.includes('vbox') ||
      lower.includes('vmware') ||
      lower.includes('tailscale') ||
      lower.includes('zerotier') ||
      lower.includes('loopback') ||
      lower.includes('hamachi') ||
      lower.includes('radmin') ||
      lower.startsWith('utun') ||
      lower.startsWith('tun') ||
      lower.startsWith('tap') ||
      lower.startsWith('wg') ||
      lower.startsWith('ppp') ||
      lower.startsWith('bridge') ||
      lower.startsWith('awdl') ||
      lower.startsWith('llw');

    const isWifiOrEth =
      lower.includes('wi-fi') ||
      lower.includes('wifi') ||
      lower.includes('wlan') ||
      lower.includes('wireless') ||
      /^en\d+$/.test(lower) ||
      lower.includes('ethernet') ||
      lower.includes('eth');

    for (const addr of addrs) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      if (addr.address.startsWith('169.254.')) continue; // link-local apipa
      let score = 50;
      if (isWifiOrEth) score += 30;
      if (isVirtual) score -= 40;
      if (addr.address.startsWith('192.168.')) score += 20;
      else if (addr.address.startsWith('10.')) score += 12;
      else if (addr.address.startsWith('172.')) score += 6;
      scored.push({ ip: addr.address, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const unique = Array.from(new Set(scored.map((s) => s.ip)));
  return unique;
}

export function generateRandomPin(): string {
  return String(crypto.randomInt(1000, 10000));
}

export class RemoteControlServer {
  private deps: RemoteServerDeps;
  private server: http.Server | null = null;
  private running = false;
  private port = 43120;
  private boundPort = 43120;
  private pinEnabled = true;
  private pin = '2026';
  private lastError: string | null = null;
  private cachedQrUrl: string | null = null;
  private cachedQrSvg: string | null = null;

  private clients = new Map<string, ConnectedSseClient>();
  private sessions = new Map<string, AuthSession>();
  private failedPinByIp = new Map<string, { count: number; lockedUntil: number }>();

  private unsubRouter: (() => void) | null = null;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private broadcastThrottleTimer: NodeJS.Timeout | null = null;
  private lastBroadcastStateSig = '';

  constructor(deps: RemoteServerDeps) {
    this.deps = deps;
    const s = deps.db.getSettings();
    this.port = this.normalizePort(s.remoteControlPort ?? 43120);
    this.pinEnabled = s.remoteControlPinEnabled ?? true;
    this.pin = this.normalizePin(s.remoteControlPin ?? '2026');
  }

  private normalizePort(raw: number): number {
    const n = Math.floor(Number(raw));
    if (!Number.isFinite(n)) return 43120;
    if (n === 0) return 0; // ephemeral port (for automated tests)
    if (n < 1024 || n > 65535) return 43120;
    return n;
  }

  private normalizePin(raw: string): string {
    const digits = String(raw || '').replace(/\D/g, '').slice(0, 6);
    return digits.length >= 4 ? digits : '2026';
  }

  async start(opts?: { port?: number; pinEnabled?: boolean; pin?: string }): Promise<RemoteControlStatus> {
    if (opts?.port !== undefined) this.port = this.normalizePort(opts.port);
    if (opts?.pinEnabled !== undefined) this.pinEnabled = Boolean(opts.pinEnabled);
    if (opts?.pin !== undefined) {
      const nextPin = this.normalizePin(opts.pin);
      if (nextPin !== this.pin) {
        this.pin = nextPin;
        this.sessions.clear();
      }
    }

    if (this.running && this.server) {
      return this.getStatus();
    }

    this.lastError = null;
    const srv = http.createServer((req, res) => {
      void this.handleRequest(req, res).catch((err) => {
        if (!res.headersSent) {
          this.sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Error interno del servidor remoto.',
          });
        }
      });
    });

    await new Promise<void>((resolve, reject) => {
      const onError = (err: NodeJS.ErrnoException) => {
        srv.removeListener('listening', onListening);
        reject(err);
      };
      const onListening = () => {
        srv.removeListener('error', onError);
        resolve();
      };
      srv.once('error', onError);
      srv.once('listening', onListening);
      srv.listen(this.port, '0.0.0.0');
    }).catch((err: NodeJS.ErrnoException) => {
      this.running = false;
      this.server = null;
      this.lastError =
        err?.code === 'EADDRINUSE'
          ? `El puerto ${this.port} ya está ocupado por otro programa. Prueba cambiar el puerto en Configuración.`
          : `No se pudo iniciar el servidor remoto: ${err?.message || String(err)}`;
    });

    if (this.lastError) {
      const status = await this.getStatus();
      this.emitStatus(status);
      return status;
    }

    this.server = srv;
    this.running = true;
    const address = srv.address();
    this.boundPort =
      address && typeof address === 'object' ? address.port : this.port;

    this.unsubRouter = this.deps.router.subscribe(() => {
      this.scheduleStateBroadcast();
    });

    this.heartbeatTimer = setInterval(() => {
      for (const client of this.clients.values()) {
        try {
          client.res.write(': ping\n\n');
        } catch {
          this.removeClient(client.id);
        }
      }
    }, 15_000);

    const status = await this.getStatus();
    this.emitStatus(status);
    return status;
  }

  async stop(): Promise<RemoteControlStatus> {
    if (this.unsubRouter) {
      this.unsubRouter();
      this.unsubRouter = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.broadcastThrottleTimer) {
      clearTimeout(this.broadcastThrottleTimer);
      this.broadcastThrottleTimer = null;
    }
    for (const client of this.clients.values()) {
      try {
        client.res.end();
      } catch {
        // ignore
      }
    }
    this.clients.clear();
    this.sessions.clear();

    if (this.server) {
      const srv = this.server;
      this.server = null;
      await new Promise<void>((resolve) => {
        srv.close(() => resolve());
        setTimeout(resolve, 600);
      });
    }
    this.running = false;
    this.lastError = null;
    const status = await this.getStatus();
    this.emitStatus(status);
    return status;
  }

  async updateConfig(patch: {
    enabled?: boolean;
    port?: number;
    pinEnabled?: boolean;
    pin?: string;
    regeneratePin?: boolean;
  }): Promise<RemoteControlStatus> {
    const prevPort = this.port;
    const nextPort = patch.port !== undefined ? this.normalizePort(patch.port) : this.port;
    const nextPinEnabled =
      patch.pinEnabled !== undefined ? Boolean(patch.pinEnabled) : this.pinEnabled;
    const nextPin = patch.regeneratePin
      ? generateRandomPin()
      : patch.pin !== undefined
        ? this.normalizePin(patch.pin)
        : this.pin;
    const nextEnabled = patch.enabled !== undefined ? Boolean(patch.enabled) : this.running;

    const pinChanged = nextPin !== this.pin || nextPinEnabled !== this.pinEnabled;
    this.port = nextPort;
    this.pinEnabled = nextPinEnabled;
    this.pin = nextPin;
    if (pinChanged) {
      this.sessions.clear();
    }

    this.deps.db.updateSettings({
      remoteControlEnabled: nextEnabled,
      remoteControlPort: nextPort,
      remoteControlPinEnabled: nextPinEnabled,
      remoteControlPin: nextPin,
    });

    if (!nextEnabled) {
      return this.stop();
    }

    if (this.running && prevPort !== nextPort) {
      await this.stop();
    }
    if (!this.running) {
      return this.start();
    }

    // Running & same port: just notify updated PIN / QR status
    const status = await this.getStatus();
    this.emitStatus(status);
    this.pushStateToAllClients();
    return status;
  }

  async getStatus(): Promise<RemoteControlStatus> {
    const activePort = this.running ? this.boundPort : this.port;
    const ips = discoverLanIpv4Addresses();
    const urls =
      ips.length > 0
        ? ips.map((ip) => `http://${ip}:${activePort}`)
        : [`http://127.0.0.1:${activePort}`];
    const primaryUrl = urls[0] ?? null;

    let qrSvg: string | null = null;
    if (this.running && primaryUrl) {
      if (this.cachedQrUrl === primaryUrl && this.cachedQrSvg) {
        qrSvg = this.cachedQrSvg;
      } else {
        try {
          qrSvg = await QRCode.toString(primaryUrl, {
            type: 'svg',
            margin: 2,
            width: 220,
            errorCorrectionLevel: 'M',
            color: { dark: '#061224', light: '#FFFFFF' },
          });
          this.cachedQrUrl = primaryUrl;
          this.cachedQrSvg = qrSvg;
        } catch {
          qrSvg = null;
        }
      }
    }

    const clients: RemoteControlClientInfo[] = Array.from(this.clients.values()).map((c) => ({
      id: c.id,
      mode: c.mode,
      deviceLabel: c.deviceLabel,
      connectedAt: c.connectedAt,
    }));

    return {
      running: this.running,
      port: activePort,
      pinEnabled: this.pinEnabled,
      pin: this.pin,
      urls,
      primaryUrl,
      qrSvg,
      connectedClients: clients.length,
      clients,
      lastError: this.lastError,
    };
  }

  private emitStatus(status: RemoteControlStatus): void {
    this.deps.onStatusChanged?.(status);
  }

  private removeClient(clientId: string): void {
    if (!this.clients.has(clientId)) return;
    this.clients.delete(clientId);
    void this.getStatus().then((st) => this.emitStatus(st));
  }

  private getInspectedOutput(state: LiveState): OutputState | null {
    return (
      state.outputs.find((o) => o.id === state.inspectedOutputId) ??
      state.outputs.find((o) => o.role === 'principal') ??
      state.outputs.find((o) => o.isLocalProgram) ??
      null
    );
  }

  private getTargetOutputIds(state: LiveState): string[] {
    if (state.selectedTargetOutputIds.length > 0) return state.selectedTargetOutputIds;
    const principal = state.outputs.find((o) => o.role === 'principal' && !o.isLocalProgram && o.connected);
    if (principal) return [principal.id];
    const local = state.outputs.find((o) => o.isLocalProgram);
    return local ? [local.id] : [];
  }

  private buildStateSignature(state: LiveState): string {
    const out = this.getInspectedOutput(state);
    const sess = out?.sessionId ? state.sessions[out.sessionId] : null;
    return JSON.stringify({
      outId: out?.id,
      sceneId: out?.scene?.id,
      sceneLabel: out?.scene?.label,
      pdfPage: out?.scene?.pdfPage?.pageNumber,
      prevId: state.previewScene?.id,
      isBlack: out?.isBlack,
      isFrozen: out?.isFrozen,
      muted: out?.muted,
      loop: out?.loop,
      logo: out?.showLogoOverlay,
      textCleared: out?.textCleared,
      transitionMs: state.transitionMs,
      locked: state.outputsLocked,
      rehearsal: state.rehearsalMode,
      liveCueId: state.liveCueId,
      sessPlay: sess?.playing,
      soloPlay: state.soloAudioChannel.playing,
      soloMuted: state.soloAudioChannel.muted,
      soloTitle: state.soloAudioChannel.title,
    });
  }

  private scheduleStateBroadcast(): void {
    if (this.clients.size === 0) return;
    const sig = this.buildStateSignature(this.deps.router.getState());
    if (sig !== this.lastBroadcastStateSig) {
      // Structural / visual change -> push IMMEDIATELY (< 10ms)
      this.lastBroadcastStateSig = sig;
      if (this.broadcastThrottleTimer) {
        clearTimeout(this.broadcastThrottleTimer);
        this.broadcastThrottleTimer = null;
      }
      this.pushStateToAllClients();
      return;
    }
    // Only media timecode changed -> throttle gently at 450ms to keep Wi-Fi silky smooth
    if (this.broadcastThrottleTimer) return;
    this.broadcastThrottleTimer = setTimeout(() => {
      this.broadcastThrottleTimer = null;
      this.pushStateToAllClients();
    }, 450);
  }

  private buildRemoteSnapshot() {
    const state = this.deps.router.getState();
    const out = this.getInspectedOutput(state);
    const sess = out?.sessionId ? state.sessions[out.sessionId] ?? null : null;
    const programs = this.deps.db.listPrograms();
    const activeProgram =
      programs.find((p) => p.id === state.activeProgramId) ?? programs[0] ?? null;

    // Build flat ordered cues for Preacher "Next up" preview and quick tap
    const flatCues: {
      blockId: string;
      blockTitle: string;
      cueId: string;
      title: string;
      type: string;
    }[] = [];
    if (activeProgram) {
      for (const blk of activeProgram.blocks) {
        if (!blk.enabled) continue;
        for (const cue of blk.subcues) {
          if (!cue.enabled) continue;
          flatCues.push({
            blockId: blk.id,
            blockTitle: blk.title,
            cueId: cue.id,
            title: cue.title,
            type: cue.type,
          });
        }
      }
    }
    const liveCueIdx = state.liveCueId
      ? flatCues.findIndex((c) => c.cueId === state.liveCueId)
      : -1;
    const nextCue =
      liveCueIdx >= 0 && liveCueIdx + 1 < flatCues.length
        ? flatCues[liveCueIdx + 1]
        : liveCueIdx === -1 && flatCues.length > 0
          ? flatCues[0]
          : null;

    return {
      timestamp: Date.now(),
      appVersion: this.deps.appVersion,
      outputsLocked: state.outputsLocked,
      rehearsalMode: state.rehearsalMode,
      transitionMs: state.transitionMs,
      lastError: state.lastError,
      liveCueId: state.liveCueId,
      activeProgramId: activeProgram?.id ?? null,
      activeProgramTitle: activeProgram?.title ?? null,
      nextCue,
      preview: state.previewScene
        ? {
            id: state.previewScene.id,
            label: state.previewScene.label,
            type: state.previewScene.type,
            bibleRef: state.previewScene.bible?.reference ?? null,
            bibleText: state.previewScene.bible?.text ?? null,
            pdfPage: state.previewScene.pdfPage ?? null,
          }
        : null,
      output: out
        ? {
            id: out.id,
            label: out.label,
            role: out.role,
            visible: out.visible,
            isBlack: out.isBlack,
            isFrozen: out.isFrozen,
            frozenLabel: out.frozenScene?.label ?? (out.isFrozen ? 'Imagen congelada' : null),
            showLogoOverlay: out.showLogoOverlay,
            textCleared: out.textCleared,
            muted: out.muted,
            loop: out.loop,
            scene: out.scene
              ? {
                  id: out.scene.id,
                  label: out.scene.label,
                  type: out.scene.type,
                  assetId: out.scene.assetId ?? null,
                  bibleRef: out.scene.bible?.reference ?? null,
                  bibleVersion: out.scene.bible?.versionName ?? null,
                  bibleText: out.scene.bible?.text ?? null,
                  pdfPage: out.scene.pdfPage ?? null,
                  manualTitle: out.scene.manualText?.title ?? null,
                  manualBody: out.scene.manualText?.body ?? null,
                  youtubeTitle: out.scene.youtube?.title ?? null,
                }
              : null,
          }
        : null,
      session: sess
        ? {
            id: sess.id,
            title: sess.title,
            playing: sess.playing,
            currentTime: sess.currentTime,
            duration: sess.duration,
          }
        : null,
      soloAudio: {
        playing: state.soloAudioChannel.playing,
        title: state.soloAudioChannel.title,
        currentTime: state.soloAudioChannel.currentTime,
        duration: state.soloAudioChannel.duration,
        muted: state.soloAudioChannel.muted,
        volume: state.soloAudioChannel.volume,
        loop: state.soloAudioChannel.loop,
      },
    };
  }

  private pushStateToAllClients(): void {
    if (this.clients.size === 0) return;
    const payload = `event: state\ndata: ${JSON.stringify(this.buildRemoteSnapshot())}\n\n`;
    for (const client of this.clients.values()) {
      try {
        client.res.write(payload);
      } catch {
        this.removeClient(client.id);
      }
    }
  }

  private sendJson(res: http.ServerResponse, status: number, body: unknown): void {
    const json = JSON.stringify(body);
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(json);
  }

  private async readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      let total = 0;
      req.on('data', (chunk: Buffer) => {
        total += chunk.length;
        if (total > MAX_BODY_BYTES) {
          reject(new Error('Solicitud demasiado grande.'));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => {
        if (chunks.length === 0) {
          resolve({});
          return;
        }
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
        } catch {
          reject(new Error('JSON inválido.'));
        }
      });
      req.on('error', reject);
    });
  }

  private resolveAuth(
    req: http.IncomingMessage,
    urlObj: URL
  ): { ok: true; mode: RemoteControlMode } | { ok: false; error: string } {
    const modeParam = (urlObj.searchParams.get('mode') || req.headers['x-remote-mode'] || '')
      .toString()
      .toLowerCase();
    const fallbackMode: RemoteControlMode = modeParam === 'preacher' ? 'preacher' : 'operator';

    if (!this.pinEnabled) {
      return { ok: true, mode: fallbackMode };
    }

    const token =
      urlObj.searchParams.get('token') ||
      (typeof req.headers['x-remote-token'] === 'string' ? req.headers['x-remote-token'] : '') ||
      '';
    if (token && this.sessions.has(token)) {
      const sess = this.sessions.get(token)!;
      return { ok: true, mode: sess.mode };
    }

    // Security: PIN authentication MUST go through rate-limited POST /api/auth to obtain a session token
    return { ok: false, error: 'PIN requerido o sesión expirada.' };
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const method = (req.method || 'GET').toUpperCase();
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname;

    // 1. Public PWA shell & assets
    if (method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
      const html = renderRemoteWebAppHtml(this.deps.appVersion);
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(html);
      return;
    }

    if (method === 'GET' && pathname === '/manifest.json') {
      this.sendJson(res, 200, {
        name: 'JA Proyecciones — Control Remoto',
        short_name: 'JA Remoto',
        start_url: '/',
        display: 'standalone',
        background_color: '#061224',
        theme_color: '#061224',
        icons: [{ src: '/icon.png', sizes: '512x512', type: 'image/png' }],
      });
      return;
    }

    if (method === 'GET' && pathname === '/icon.png') {
      const iconPath = this.deps.getIconPngPath();
      if (iconPath && fs.existsSync(iconPath)) {
        const ext = path.extname(iconPath).toLowerCase();
        const mime =
          ext === '.jpg' || ext === '.jpeg'
            ? 'image/jpeg'
            : ext === '.webp'
              ? 'image/webp'
              : 'image/png';
        res.writeHead(200, {
          'Content-Type': mime,
          'Cache-Control': 'public, max-age=3600',
        });
        const stream = fs.createReadStream(iconPath);
        stream.on('error', () => {
          if (!res.headersSent) res.writeHead(404);
          res.end();
        });
        stream.pipe(res);
        return;
      }
      res.writeHead(404);
      res.end();
      return;
    }

    // 2. Public info & authentication
    if (method === 'GET' && pathname === '/api/info') {
      this.sendJson(res, 200, {
        ok: true,
        productName: 'JA Proyecciones Lab',
        version: this.deps.appVersion,
        pinRequired: this.pinEnabled,
        pinLength: Math.max(4, Math.min(6, this.pin.length || 4)),
      });
      return;
    }

    if (method === 'POST' && pathname === '/api/auth') {
      const remoteIp = req.socket.remoteAddress || 'local';
      const now = Date.now();
      const attempt = this.failedPinByIp.get(remoteIp);
      if (attempt && attempt.lockedUntil > now) {
        const waitSec = Math.ceil((attempt.lockedUntil - now) / 1000);
        this.sendJson(res, 429, {
          ok: false,
          error: `Demasiados intentos. Espera ${waitSec}s e intenta de nuevo.`,
        });
        return;
      }

      const body = await this.readJsonBody(req);
      const mode: RemoteControlMode =
        body.mode === 'preacher' ? 'preacher' : 'operator';
      const submittedPin = String(body.pin ?? '').trim();

      if (this.pinEnabled && submittedPin !== this.pin) {
        const prevCount = (attempt?.count ?? 0) + 1;
        this.failedPinByIp.set(remoteIp, {
          count: prevCount,
          lockedUntil: prevCount >= 5 ? now + 15_000 : 0,
        });
        this.sendJson(res, 401, { ok: false, error: 'PIN incorrecto.' });
        return;
      }

      this.failedPinByIp.delete(remoteIp);
      const token = crypto.randomBytes(24).toString('hex');
      this.sessions.set(token, { token, mode, createdAt: now });
      this.sendJson(res, 200, {
        ok: true,
        token,
        mode,
        pinRequired: this.pinEnabled,
        state: this.buildRemoteSnapshot(),
      });
      return;
    }

    // 3. Authenticated routes
    const auth = this.resolveAuth(req, urlObj);
    if (!auth.ok) {
      this.sendJson(res, 401, { ok: false, error: auth.error });
      return;
    }

    if (method === 'GET' && pathname === '/api/state') {
      this.sendJson(res, 200, {
        ok: true,
        mode: auth.mode,
        state: this.buildRemoteSnapshot(),
      });
      return;
    }

    if (method === 'GET' && pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      const clientId = crypto.randomBytes(8).toString('hex');
      const client: ConnectedSseClient = {
        id: clientId,
        mode: auth.mode,
        deviceLabel: detectDeviceLabel(String(req.headers['user-agent'] || '')),
        connectedAt: new Date().toISOString(),
        res,
      };
      this.clients.set(clientId, client);
      res.write(`event: state\ndata: ${JSON.stringify(this.buildRemoteSnapshot())}\n\n`);
      void this.getStatus().then((st) => this.emitStatus(st));

      req.on('close', () => {
        this.removeClient(clientId);
      });
      return;
    }

    if (method === 'GET' && pathname === '/api/live-frame') {
      const state = this.deps.router.getState();
      const out = this.getInspectedOutput(state);
      if (!out) {
        this.sendJson(res, 404, { ok: false, error: 'Sin salida activa.' });
        return;
      }
      const dataUrl =
        out.isFrozen && out.frozenSnapshotUrl?.startsWith('data:')
          ? out.frozenSnapshotUrl
          : this.deps.captureLiveFrameDataUrl
            ? await this.deps.captureLiveFrameDataUrl(out.id)
            : await this.deps.captureOutputFrame(out.id);
      if (!dataUrl) {
        this.sendJson(res, 200, { ok: true, image: null });
        return;
      }
      this.sendJson(res, 200, { ok: true, image: dataUrl });
      return;
    }

    if (method === 'GET' && pathname === '/api/asset-thumb') {
      const assetId = urlObj.searchParams.get('id') || '';
      const asset = assetId ? this.deps.db.getAsset(assetId) : null;
      if (!asset || asset.mediaType !== 'image') {
        res.writeHead(404);
        res.end();
        return;
      }
      const settings = this.deps.db.getSettings();
      const candidates = [
        asset.managedPath,
        asset.externalPath,
        asset.rootPath && asset.relativePath ? path.join(asset.rootPath, asset.relativePath) : null,
        settings.libraryRoot && asset.relativePath
          ? path.join(settings.libraryRoot, asset.relativePath)
          : null,
      ].filter((p): p is string => Boolean(p));
      const filePath = candidates.find((p) => {
        try {
          return fs.existsSync(p) && fs.statSync(p).isFile();
        } catch {
          return false;
        }
      });
      if (!filePath) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, {
        'Content-Type': asset.mimeType || 'image/png',
        'Cache-Control': 'private, max-age=3600',
      });
      const stream = fs.createReadStream(filePath);
      stream.on('error', () => {
        if (!res.headersSent) res.writeHead(404);
        res.end();
      });
      stream.pipe(res);
      return;
    }

    if (method === 'GET' && pathname === '/api/library') {
      const result = this.handleLibraryQuery(urlObj);
      this.sendJson(res, 200, { ok: true, ...result });
      return;
    }

    if (method === 'POST' && pathname === '/api/action') {
      const body = await this.readJsonBody(req);
      const outcome = await this.handleAction(body, auth.mode);
      this.sendJson(res, outcome.status, outcome.payload);
      return;
    }

    this.sendJson(res, 404, { ok: false, error: 'Ruta no encontrada.' });
  }

  private handleLibraryQuery(urlObj: URL): Record<string, unknown> {
    const tab = (urlObj.searchParams.get('tab') || 'programs').toLowerCase();
    const q = (urlObj.searchParams.get('q') || '').trim().toLowerCase();

    if (tab === 'programs') {
      const programs = this.deps.db.listPrograms().map((p) => ({
        id: p.id,
        title: p.title,
        blocks: p.blocks
          .filter((b) => b.enabled)
          .map((b) => ({
            id: b.id,
            title: b.title,
            cues: b.subcues
              .filter((c) => c.enabled)
              .map((c) => ({
                id: c.id,
                title: c.title,
                type: c.type,
                assetId: c.assetId ?? c.pdfAssetId ?? c.hymnalItemId ?? null,
                pdfPageNumber: c.pdfPage ?? null,
              })),
          })),
      }));
      return { programs };
    }

    if (tab === 'bibles') {
      const versions = this.deps.db.listBibleVersions();
      const versionId = urlObj.searchParams.get('versionId') || versions[0]?.id || '';
      const book = urlObj.searchParams.get('book') || '';
      const chapterRaw = urlObj.searchParams.get('chapter');
      const rawQuery = (urlObj.searchParams.get('q') || '').trim();

      if (!versionId) {
        return { versions: [], books: [], chapters: [], verses: [] };
      }

      if (rawQuery) {
        const verses = this.deps.db.searchBibleVerses(versionId, rawQuery, 45);
        return { versions, versionId, verses };
      }

      const books = this.deps.db.getBibleBooks(versionId);
      const selectedBook = book && books.includes(book) ? book : books[0] || '';
      const chapters = selectedBook ? this.deps.db.getBibleChapters(versionId, selectedBook) : [];
      const selectedChapter =
        chapterRaw && Number.isFinite(Number(chapterRaw))
          ? Number(chapterRaw)
          : chapters[0] ?? 1;
      const verses = selectedBook
        ? this.deps.db.getBibleChapter(versionId, selectedBook, selectedChapter)
        : [];
      return {
        versions,
        versionId,
        books,
        book: selectedBook,
        chapters,
        chapter: selectedChapter,
        verses,
      };
    }

    if (tab === 'hymnal' || tab === 'cantos') {
      const collectionId: HymnalCollectionId = tab === 'cantos' ? 'cantos-juveniles' : 'himnario';
      let items = this.deps.db.listHymnalItems(collectionId);
      if (q) {
        items = items.filter((item) => {
          const numStr = item.number !== null ? String(item.number).padStart(3, '0') : '';
          return (
            item.title.toLowerCase().includes(q) ||
            numStr.includes(q) ||
            (item.number !== null && String(item.number) === q)
          );
        });
      }
      const pageSize = Math.max(12, Math.min(60, Number(urlObj.searchParams.get('pageSize') || 36)));
      const total = items.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const page = Math.max(1, Math.min(totalPages, Number(urlObj.searchParams.get('page') || 1)));
      const slice = items.slice((page - 1) * pageSize, page * pageSize);
      return {
        collectionId,
        total,
        page,
        pageSize,
        totalPages,
        items: slice.map((it) => ({
          id: it.id,
          title: it.title,
          hymnNumber: it.number,
          mediaType: it.mediaType,
        })),
      };
    }

    if (tab === 'presentations') {
      const pdfs = this.deps.db
        .listAssets()
        .filter((a) => a.mediaType === 'pdf' && (!q || a.displayName.toLowerCase().includes(q)))
        .slice(0, 60)
        .map((a) => ({
          id: a.id,
          displayName: a.displayName,
          pageCount: null,
        }));
      const slides = this.deps.db
        .listSlides()
        .filter((s) => !q || s.title.toLowerCase().includes(q))
        .slice(0, 60)
        .map((s) => ({ id: s.id, title: s.title }));
      return { pdfs, slides };
    }

    const HONOR_CLUB_CATEGORIES = new Set([
      'honores-mexico',
      'honores-biblia',
      'aventureros',
      'conquistadores',
      'guias-mayores',
      'ja-lj',
      'musica-ceremonial',
      'logos-clases',
    ]);

    if (tab === 'honors') {
      const section = (urlObj.searchParams.get('section') || 'all').toLowerCase();
      const settings = this.deps.db.getSettings();
      const hiddenIds = new Set(settings.hiddenClubAssetIds ?? []);
      const allAvailableAssets = this.deps.db
        .listAssets()
        .filter(
          (a) =>
            !hiddenIds.has(a.id) &&
            a.status === 'available' &&
            (a.mediaType === 'image' || a.mediaType === 'video' || a.mediaType === 'audio')
        );
      const allHonorAssets = allAvailableAssets.filter((a) =>
        HONOR_CLUB_CATEGORIES.has(a.category)
      );

      const mapSection = (cat: string): string => {
        if (cat === 'honores-mexico' || cat === 'honores-biblia' || cat === 'musica-ceremonial') return 'honores';
        if (cat === 'aventureros') return 'aventureros';
        if (cat === 'conquistadores') return 'conquistadores';
        if (cat === 'guias-mayores') return 'guias-mayores';
        return 'ja-lj';
      };

      const counts: Record<string, number> = {
        all: allHonorAssets.length,
        honores: 0,
        aventureros: 0,
        conquistadores: 0,
        'guias-mayores': 0,
        'ja-lj': 0,
        plantillas: 0,
      };
      for (const a of allHonorAssets) {
        counts[mapSection(a.category)] = (counts[mapSection(a.category)] || 0) + 1;
      }

      const templates = this.deps.db
        .listCustomTemplates()
        .filter((t) => !t.hidden)
        .map((t) => ({
          id: t.id || t.title,
          title: t.title,
          subtitle: t.subtitle || '',
          body: t.body,
          ministry: t.ministry || 'general',
          kind: t.kind || 'template',
        }));
      counts.plantillas = templates.length;

      // Dynamic church & custom ministries (MM, MIA, Esc. Sabática, custom sections)
      const BASE_CLUB_IDS = new Set(['general', 'aventureros', 'conquistadores', 'gm', 'ja', 'lj', 'mexico', 'biblia']);
      const visibleMinistries = getVisibleMinistries(settings.customMinistries);
      const customSections = visibleMinistries
        .filter((m) => !BASE_CLUB_IDS.has(m.id))
        .map((m) => {
          const assetCount = allAvailableAssets.filter(
            (a) => normalizeMinistryId(a.ministry) === m.id
          ).length;
          const tplCount = templates.filter(
            (t) => normalizeMinistryId(t.ministry) === m.id
          ).length;
          return {
            id: m.id,
            label: `${m.icon} ${m.shortName || m.name}`,
            count: assetCount + tplCount,
            pinned: Boolean(m.pinnedToSidebar),
          };
        })
        .filter((cs) => cs.pinned || cs.count > 0);

      const isMinistrySection = section.startsWith('min:');
      const targetMinistryId = isMinistrySection ? normalizeMinistryId(section.slice(4)) : null;

      const filteredAssets = (isMinistrySection ? allAvailableAssets : allHonorAssets)
        .filter((a) => {
          if (isMinistrySection) {
            if (normalizeMinistryId(a.ministry) !== targetMinistryId) return false;
          } else {
            if (section !== 'all' && section !== 'plantillas' && mapSection(a.category) !== section) {
              return false;
            }
            if (section === 'plantillas') return false;
          }
          return !q || a.displayName.toLowerCase().includes(q) || a.category.toLowerCase().includes(q);
        })
        .slice(0, 120)
        .map((a) => ({
          id: a.id,
          displayName: a.displayName,
          mediaType: a.mediaType,
          category: a.category,
          section: isMinistrySection ? section : mapSection(a.category),
          hasThumb: a.mediaType === 'image',
        }));

      const filteredTemplates = isMinistrySection
        ? templates.filter(
            (t) =>
              normalizeMinistryId(t.ministry) === targetMinistryId &&
              (!q || t.title.toLowerCase().includes(q) || t.body.toLowerCase().includes(q))
          )
        : section === 'plantillas' || section === 'all'
          ? templates.filter(
              (t) =>
                !q ||
                t.title.toLowerCase().includes(q) ||
                t.body.toLowerCase().includes(q)
            )
          : [];

      return {
        section,
        counts,
        customSections,
        assets: filteredAssets,
        templates: filteredTemplates.slice(0, 60),
      };
    }

    if (tab === 'media') {
      const kind = (urlObj.searchParams.get('kind') || 'video').toLowerCase();
      const allAssets = this.deps.db.listAssets();
      const pureMedia = allAssets.filter(
        (a) =>
          (a.mediaType === 'video' || a.mediaType === 'image' || a.mediaType === 'audio') &&
          a.category !== 'himnos' &&
          a.category !== 'aspirantes' &&
          !HONOR_CLUB_CATEGORIES.has(a.category) &&
          a.status === 'available'
      );

      const videos = pureMedia.filter((a) => a.mediaType === 'video' && a.category !== 'fondos');
      const images = pureMedia.filter((a) => a.mediaType === 'image' && a.category !== 'fondos');
      const audios = pureMedia.filter((a) => a.mediaType === 'audio');
      const backgrounds = pureMedia.filter(
        (a) => a.category === 'fondos' && (a.mediaType === 'image' || a.mediaType === 'video')
      );
      const youtubeAll = this.deps.db.getSettings().savedYouTubeVideos ?? [];

      const counts = {
        video: videos.length,
        image: images.length,
        audio: audios.length,
        backgrounds: backgrounds.length,
        youtube: youtubeAll.length,
      };

      const sourceAssets =
        kind === 'video'
          ? videos
          : kind === 'image'
            ? images
            : kind === 'audio'
              ? audios
              : kind === 'backgrounds'
                ? backgrounds
                : kind === 'youtube'
                  ? []
                  : pureMedia;

      const filteredAssets = sourceAssets
        .filter((a) => !q || a.displayName.toLowerCase().includes(q))
        .slice(0, 100)
        .map((a) => ({
          id: a.id,
          displayName: a.displayName,
          mediaType: a.mediaType,
          category: a.category,
          hasThumb: a.mediaType === 'image',
        }));

      const youtube =
        kind === 'youtube' || kind === 'all'
          ? youtubeAll
              .filter((v) => !q || v.title.toLowerCase().includes(q))
              .slice(0, 60)
          : [];

      return { kind, counts, assets: filteredAssets, youtube };
    }

    return {};
  }

  private getActiveBibleStyle(): BibleStyleConfig {
    return this.deps.db.getActiveBibleStyle();
  }

  private buildAssetScene(asset: Asset): ScenePayload {
    const type: ScenePayload['type'] =
      asset.mediaType === 'video'
        ? 'asset-video'
        : asset.mediaType === 'audio'
          ? 'asset-audio'
          : asset.mediaType === 'pdf'
            ? 'pdf-page'
            : 'asset-image';
    return {
      id: `remote-asset-${asset.id}`,
      label: asset.displayName,
      type,
      assetId: asset.id,
      mediaUrl: `ja-media://asset/${encodeURIComponent(asset.id)}`,
      mimeType: asset.mimeType,
      aspectFit: 'contain',
      pdfPage:
        asset.mediaType === 'pdf'
          ? {
              pdfUrl: `ja-media://asset/${encodeURIComponent(asset.id)}`,
              pageNumber: 1,
              title: asset.displayName,
            }
          : undefined,
    };
  }

  private buildCueScene(program: Program, cue: Cue): ScenePayload | null {
    const targetAssetId = cue.pdfAssetId || cue.assetId;
    if (targetAssetId) {
      const asset = this.deps.db.getAsset(targetAssetId);
      if (asset) {
        const scene = this.buildAssetScene(asset);
        if (cue.aspectFit) scene.aspectFit = cue.aspectFit;
        if (scene.type === 'pdf-page' && scene.pdfPage && cue.pdfPage) {
          scene.pdfPage.pageNumber = cue.pdfPage;
          scene.id = `pdf-${asset.id}-p${cue.pdfPage}`;
          scene.label = `${asset.displayName} (pág. ${cue.pdfPage})`;
        }
        scene.sourceCueId = cue.id;
        return scene;
      }
    }
    const hymnalTargetId = cue.hymnalItemId || cue.assetId;
    if (hymnalTargetId) {
      const hymnalItem = [
        ...this.deps.db.listHymnalItems('himnario'),
        ...this.deps.db.listHymnalItems('cantos-juveniles'),
      ].find((h) => h.id === hymnalTargetId);
      if (hymnalItem) {
        return {
          id: `remote-hymn-${hymnalItem.id}`,
          label: hymnalItem.title,
          type: hymnalItem.mediaType === 'audio' ? 'asset-audio' : 'asset-video',
          assetId: hymnalItem.id,
          mediaUrl: `ja-media://hymnal-item/${encodeURIComponent(hymnalItem.id)}`,
          aspectFit: 'contain',
          sourceCueId: cue.id,
        };
      }
    }
    if (cue.bibleReference && cue.bibleText) {
      return {
        id: `remote-bible-cue-${cue.id}`,
        label: cue.bibleVersionName
          ? `${cue.bibleReference} (${cue.bibleVersionName})`
          : cue.bibleReference,
        type: 'bible',
        aspectFit: 'contain',
        bible: {
          reference: cue.bibleReference,
          versionName: cue.bibleVersionName || '',
          text: cue.bibleText,
          slideIndex: 0,
          totalSlides: 1,
          style: cue.bibleStyle ?? this.getActiveBibleStyle(),
        },
        sourceCueId: cue.id,
      };
    }
    if (cue.youtubeId) {
      const saved = (this.deps.db.getSettings().savedYouTubeVideos ?? []).find(
        (v) => v.videoId === cue.youtubeId
      );
      return {
        id: `remote-yt-${cue.youtubeId}`,
        label: saved?.title || cue.title,
        type: 'youtube',
        aspectFit: 'contain',
        youtube: {
          videoId: cue.youtubeId,
          title: saved?.title || cue.title,
          embedUrl:
            saved?.embedUrl ||
            `https://www.youtube-nocookie.com/embed/${encodeURIComponent(cue.youtubeId)}?rel=0&playsinline=1`,
          originalUrl:
            saved?.originalUrl || `https://www.youtube.com/watch?v=${encodeURIComponent(cue.youtubeId)}`,
        },
        sourceCueId: cue.id,
      };
    }
    if (cue.slideId) {
      const slide = this.deps.db.listSlides().find((s) => s.id === cue.slideId);
      if (slide) {
        return {
          id: `remote-slide-${slide.id}`,
          label: slide.title,
          type: 'slide',
          aspectFit: 'contain',
          slide,
          sourceCueId: cue.id,
        };
      }
    }
    if (cue.manualText) {
      return {
        id: `remote-text-${cue.id}`,
        label: cue.title || program.title,
        type: 'manual-text',
        aspectFit: 'contain',
        manualText: cue.manualText,
        sourceCueId: cue.id,
      };
    }
    return null;
  }

  private stepLiveBibleVerse(direction: 'next' | 'prev'): boolean {
    const state = this.deps.router.getState();
    const out = this.getInspectedOutput(state);
    if (!out || out.scene?.type !== 'bible' || !out.scene.bible) return false;
    const ref = out.scene.bible.reference;
    const m = ref.match(/^(.+?)\s+(\d+):(\d+)(?:\s*[-–]\s*(\d+))?$/);
    if (!m) return false;
    const book = m[1].trim();
    const chapter = Number(m[2]);
    const vStart = Number(m[3]);
    const vEnd = m[4] ? Number(m[4]) : vStart;

    const versions = this.deps.db.listBibleVersions();
    const vName = out.scene.bible.versionName;
    const version =
      versions.find((v) => v.abbreviation === vName || v.name === vName) ?? versions[0];
    if (!version) return false;

    const verses = this.deps.db.getBibleChapter(version.id, book, chapter);
    if (verses.length === 0) return false;

    const targetNum = direction === 'next' ? vEnd + 1 : Math.max(1, vStart - 1);
    const found: BibleVerse | undefined = verses.find((v) => v.verse === targetNum);
    if (!found) return false;

    const nextRef = `${book} ${chapter}:${found.verse}`;
    const nextScene: ScenePayload = {
      id: `remote-bible-${version.id}-${nextRef}`,
      label: `${nextRef} (${version.abbreviation})`,
      type: 'bible',
      aspectFit: 'contain',
      bible: {
        reference: nextRef,
        versionName: version.abbreviation || version.name,
        text: found.text,
        slideIndex: 0,
        totalSlides: 1,
        style: out.scene.bible.style ?? this.getActiveBibleStyle(),
      },
    };
    this.deps.router.publishToOutputs({
      scene: nextScene,
      targetOutputIds: this.getTargetOutputIds(state),
    });
    return true;
  }

  private stepActiveProgramCue(direction: 'next' | 'prev'): boolean {
    const state = this.deps.router.getState();
    const programs = this.deps.db.listPrograms();
    const program = programs.find((p) => p.id === state.activeProgramId) ?? programs[0];
    if (!program) return false;

    const entries: { blockId: string; cue: Cue }[] = [];
    for (const blk of program.blocks) {
      if (!blk.enabled) continue;
      for (const cue of blk.subcues) {
        if (!cue.enabled) continue;
        entries.push({ blockId: blk.id, cue });
      }
    }
    if (entries.length === 0) return false;

    const curIdx = state.liveCueId
      ? entries.findIndex((e) => e.cue.id === state.liveCueId)
      : -1;
    const nextIdx =
      direction === 'next'
        ? Math.min(entries.length - 1, curIdx + 1)
        : Math.max(0, curIdx <= 0 ? 0 : curIdx - 1);
    const chosen = entries[nextIdx];
    if (!chosen) return false;

    const scene = this.buildCueScene(program, chosen.cue);
    if (!scene) return false;
    this.deps.router.publishToOutputs({
      scene,
      targetOutputIds: this.getTargetOutputIds(state),
      blockId: chosen.blockId,
      cueId: chosen.cue.id,
    });
    return true;
  }

  private async handleAction(
    body: Record<string, unknown>,
    mode: RemoteControlMode
  ): Promise<{ status: number; payload: Record<string, unknown> }> {
    const type = String(body.type || '');
    const state = this.deps.router.getState();
    const out = this.getInspectedOutput(state);

    // Actions allowed for Preacher mode (strictly safe slide/verse stepping & optional black screen)
    const preacherAllowed = new Set(['smart-step', 'presentation-step', 'toggle-black']);
    if (mode === 'preacher' && !preacherAllowed.has(type)) {
      return {
        status: 403,
        payload: {
          ok: false,
          error: 'Acción solo disponible en Modo Operador (Cabina).',
        },
      };
    }

    if (type === 'smart-step' || type === 'presentation-step') {
      const direction =
        body.direction === 'prev' || body.direction === 'first' || body.direction === 'last'
          ? body.direction
          : 'next';

      if (out?.scene?.type === 'pdf-page') {
        this.deps.router.stepLivePdfPage(out.id, direction);
        return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
      }
      if (out?.scene?.type === 'bible' && (direction === 'next' || direction === 'prev')) {
        this.stepLiveBibleVerse(direction);
        return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
      }
      if (type === 'smart-step' && (direction === 'next' || direction === 'prev')) {
        this.stepActiveProgramCue(direction);
        return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
      }
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'toggle-black') {
      if (!out) return { status: 400, payload: { ok: false, error: 'No hay salida activa.' } };
      this.deps.router.setOutputAction(out.id, {
        type: 'toggle-black',
        force: typeof body.force === 'boolean' ? body.force : undefined,
      });
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    // Operator-only actions below
    if (type === 'project-preview') {
      this.deps.router.publishToOutputs({
        targetOutputIds: this.getTargetOutputIds(state),
      });
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'toggle-logo') {
      if (!out) return { status: 400, payload: { ok: false, error: 'No hay salida activa.' } };
      this.deps.router.setOutputAction(out.id, {
        type: 'toggle-logo',
        logoAssetId: this.deps.db.getSettings().defaultLogoAssetId,
      });
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'clear-text') {
      if (!out) return { status: 400, payload: { ok: false, error: 'No hay salida activa.' } };
      this.deps.router.setOutputAction(out.id, { type: 'clear-text' });
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'clear-program') {
      if (!out) return { status: 400, payload: { ok: false, error: 'No hay salida activa.' } };
      this.deps.router.setOutputAction(out.id, { type: 'clear-program' });
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'toggle-freeze') {
      if (!out) return { status: 400, payload: { ok: false, error: 'No hay salida activa.' } };
      const willFreeze = typeof body.force === 'boolean' ? body.force : !out.isFrozen;
      let frozenSnapshotUrl: string | null = null;
      if (willFreeze && !(state.outputsLocked && !out.isLocalProgram)) {
        frozenSnapshotUrl = await this.deps.captureOutputFrame(out.id);
      }
      this.deps.router.setOutputAction(out.id, {
        type: 'toggle-freeze',
        force: willFreeze,
        frozenSnapshotUrl,
      });
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'set-mute') {
      if (!out) return { status: 400, payload: { ok: false, error: 'No hay salida activa.' } };
      this.deps.router.setOutputAction(out.id, {
        type: 'set-mute',
        muted: typeof body.muted === 'boolean' ? body.muted : !out.muted,
      });
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'set-loop') {
      if (!out) return { status: 400, payload: { ok: false, error: 'No hay salida activa.' } };
      this.deps.router.setOutputAction(out.id, {
        type: 'set-loop',
        loop: typeof body.loop === 'boolean' ? body.loop : !out.loop,
      });
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'set-transition') {
      const ms = Math.max(0, Math.min(1200, Math.round(Number(body.transitionMs ?? 500))));
      this.deps.router.setTransitionMs(ms);
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'session-cmd') {
      if (!out) return { status: 400, payload: { ok: false, error: 'No hay salida activa.' } };
      const action = String(body.action || 'play') as 'play' | 'pause' | 'stop' | 'restart' | 'seek';
      this.deps.router.controlOutputSession(out.id, {
        action,
        value: typeof body.value === 'number' ? body.value : undefined,
      });
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'solo-audio-cmd') {
      const action = String(body.action || 'pause') as
        | 'play'
        | 'pause'
        | 'stop'
        | 'mute'
        | 'volume'
        | 'loop';
      this.deps.router.controlSoloAudio({
        action,
        muted: typeof body.muted === 'boolean' ? body.muted : undefined,
        value: typeof body.value === 'number' ? body.value : undefined,
        loop: typeof body.loop === 'boolean' ? body.loop : undefined,
      });
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'project-bible') {
      const versionId = String(body.versionId || '');
      const book = String(body.book || '');
      const chapter = Number(body.chapter || 1);
      const verseStart = Number(body.verseStart || 1);
      const verseEnd = Number(body.verseEnd || verseStart);
      const previewOnly = Boolean(body.previewOnly);

      const versions = this.deps.db.listBibleVersions();
      const version = versions.find((v) => v.id === versionId) ?? versions[0];
      if (!version) return { status: 404, payload: { ok: false, error: 'Biblia no encontrada.' } };

      const chapterVerses = this.deps.db.getBibleChapter(version.id, book, chapter);
      const picked = chapterVerses.filter((v) => v.verse >= verseStart && v.verse <= verseEnd);
      if (picked.length === 0) {
        return { status: 404, payload: { ok: false, error: 'Versículo no encontrado.' } };
      }

      const refLabel =
        verseEnd > verseStart
          ? `${book} ${chapter}:${verseStart}-${verseEnd}`
          : `${book} ${chapter}:${verseStart}`;
      const scene: ScenePayload = {
        id: `remote-bible-${version.id}-${refLabel}`,
        label: `${refLabel} (${version.abbreviation})`,
        type: 'bible',
        aspectFit: 'contain',
        bible: {
          reference: refLabel,
          versionName: version.abbreviation || version.name,
          text: picked.map((v) => (picked.length > 1 ? `${v.verse}. ${v.text}` : v.text)).join(' '),
          slideIndex: 0,
          totalSlides: 1,
          style: this.getActiveBibleStyle(),
        },
      };
      if (previewOnly) {
        this.deps.router.setPreviewScene(scene);
      } else {
        this.deps.router.publishToOutputs({ scene, targetOutputIds: this.getTargetOutputIds(state) });
      }
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'project-hymnal') {
      const itemId = String(body.itemId || '');
      const collectionId: HymnalCollectionId =
        body.collectionId === 'cantos' || body.collectionId === 'cantos-juveniles'
          ? 'cantos-juveniles'
          : 'himnario';
      const item = this.deps.db.listHymnalItems(collectionId).find((h) => h.id === itemId);
      if (!item) return { status: 404, payload: { ok: false, error: 'Himno/canto no encontrado.' } };

      const mediaUrl = `ja-media://hymnal-item/${encodeURIComponent(item.id)}`;
      const label =
        item.number !== null
          ? `${String(item.number).padStart(3, '0')} · ${item.title}`
          : item.title;

      if (body.audioOnly) {
        this.deps.router.controlSoloAudio({
          action: 'load',
          assetId: item.id,
          mediaUrl,
          title: `${label} (solo audio)`,
        });
        return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
      }

      const scene: ScenePayload = {
        id: `remote-hymn-${item.id}`,
        label,
        type: item.mediaType === 'audio' ? 'asset-audio' : 'asset-video',
        assetId: item.id,
        mediaUrl,
        aspectFit: 'contain',
      };
      if (body.previewOnly) {
        this.deps.router.setPreviewScene(scene);
      } else {
        this.deps.router.publishToOutputs({ scene, targetOutputIds: this.getTargetOutputIds(state) });
      }
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'project-asset' || type === 'project-pdf-page') {
      const assetId = String(body.assetId || '');
      const asset = this.deps.db.getAsset(assetId);
      if (!asset) return { status: 404, payload: { ok: false, error: 'Recurso no encontrado.' } };
      const scene = this.buildAssetScene(asset);
      if (type === 'project-pdf-page' && scene.pdfPage) {
        const pageNumber = Math.max(1, Number(body.pageNumber || 1));
        scene.pdfPage.pageNumber = pageNumber;
        scene.id = `pdf-${asset.id}-p${pageNumber}`;
        const tot = scene.pdfPage.totalPages ? `/${scene.pdfPage.totalPages}` : '';
        scene.label = `${asset.displayName} (pág. ${pageNumber}${tot})`;
      }
      if (body.previewOnly) {
        this.deps.router.setPreviewScene(scene);
      } else {
        this.deps.router.publishToOutputs({ scene, targetOutputIds: this.getTargetOutputIds(state) });
      }
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'project-template') {
      const templateId = String(body.templateId || '');
      const tpl = this.deps.db
        .listCustomTemplates()
        .find((t) => (t.id || t.title) === templateId);
      if (!tpl) {
        return { status: 404, payload: { ok: false, error: 'Plantilla no encontrada.' } };
      }
      const scene: ScenePayload = {
        id: `remote-tpl-${tpl.id || tpl.title}`,
        label: tpl.title,
        type: 'manual-text',
        aspectFit: 'contain',
        manualText: tpl,
      };
      if (body.previewOnly) {
        this.deps.router.setPreviewScene(scene);
      } else {
        this.deps.router.publishToOutputs({ scene, targetOutputIds: this.getTargetOutputIds(state) });
      }
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'project-slide') {
      const slideId = String(body.slideId || '');
      const slide = this.deps.db.listSlides().find((s) => s.id === slideId);
      if (!slide) return { status: 404, payload: { ok: false, error: 'Diapositiva no encontrada.' } };
      const scene: ScenePayload = {
        id: `remote-slide-${slide.id}`,
        label: slide.title,
        type: 'slide',
        aspectFit: 'contain',
        slide,
      };
      if (body.previewOnly) {
        this.deps.router.setPreviewScene(scene);
      } else {
        this.deps.router.publishToOutputs({ scene, targetOutputIds: this.getTargetOutputIds(state) });
      }
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'project-youtube') {
      const videoId = String(body.videoId || '');
      const video = (this.deps.db.getSettings().savedYouTubeVideos ?? []).find(
        (v) => v.videoId === videoId
      );
      if (!video) return { status: 404, payload: { ok: false, error: 'Video YouTube no encontrado.' } };

      if (body.audioOnly) {
        this.deps.router.controlSoloAudio({
          action: 'load',
          assetId: `yt:${video.videoId}`,
          mediaUrl: `youtube:${video.videoId}`,
          title: `${video.title} (YouTube · Solo audio)`,
        });
        return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
      }

      const scene: ScenePayload = {
        id: `remote-yt-${video.videoId}`,
        label: video.title,
        type: 'youtube',
        aspectFit: 'contain',
        youtube: {
          videoId: video.videoId,
          title: video.title,
          embedUrl: video.embedUrl,
          originalUrl: video.originalUrl,
        },
      };
      if (body.previewOnly) {
        this.deps.router.setPreviewScene(scene);
      } else {
        this.deps.router.publishToOutputs({ scene, targetOutputIds: this.getTargetOutputIds(state) });
      }
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    if (type === 'project-cue') {
      const programId = String(body.programId || '');
      const blockId = String(body.blockId || '');
      const cueId = String(body.cueId || '');
      const program =
        this.deps.db.getProgram(programId) ?? this.deps.db.listPrograms()[0] ?? null;
      if (!program) return { status: 404, payload: { ok: false, error: 'Programa no encontrado.' } };

      const blk = program.blocks.find((b) => b.id === blockId);
      const cue = blk?.subcues.find((c) => c.id === cueId);
      if (!blk || !cue) {
        return { status: 404, payload: { ok: false, error: 'Elemento del programa no encontrado.' } };
      }
      const scene = this.buildCueScene(program, cue);
      if (!scene) {
        return {
          status: 400,
          payload: { ok: false, error: 'Este elemento no tiene recurso visual asignado.' },
        };
      }
      if (body.previewOnly) {
        this.deps.router.setPreviewScene(scene);
      } else {
        this.deps.router.publishToOutputs({
          scene,
          targetOutputIds: this.getTargetOutputIds(state),
          blockId: blk.id,
          cueId: cue.id,
        });
      }
      return { status: 200, payload: { ok: true, state: this.buildRemoteSnapshot() } };
    }

    return { status: 400, payload: { ok: false, error: `Acción no reconocida: ${type}` } };
  }
}
