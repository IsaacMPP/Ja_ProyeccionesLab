// =============================================================================
// YouTube Official URL Validator (Section 10.1, T20)
// Strict host whitelist + 11-character video ID validation.
// Never allows arbitrary URLs or hidden audio extraction.
// =============================================================================

const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

export interface ParsedYouTubeUrl {
  ok: boolean;
  videoId?: string;
  embedUrl?: string;
  originalUrl?: string;
  error?: string;
}

export function parseAndValidateYouTubeUrl(rawInput: string): ParsedYouTubeUrl {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Ingresa una URL válida de YouTube.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'La dirección ingresada no es una URL válida.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Solo se permiten direcciones https:// de YouTube.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YT_HOSTS.has(host)) {
    return {
      ok: false,
      error: `Dominio no permitido (${host}). Solo se aceptan hosts oficiales de YouTube.`,
    };
  }

  let videoId: string | null = null;
  if (host.includes('youtu.be')) {
    videoId = parsed.pathname.replace(/^\/+/, '').split('/')[0] || null;
  } else if (parsed.pathname === '/watch') {
    videoId = parsed.searchParams.get('v');
  } else if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/shorts/') || parsed.pathname.startsWith('/live/')) {
    videoId = parsed.pathname.split('/')[2] || null;
  }

  if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    return {
      ok: false,
      error: 'No se encontró un identificador válido de video de YouTube (11 caracteres).',
    };
  }

  return {
    ok: true,
    videoId,
    originalUrl: `https://www.youtube.com/watch?v=${videoId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&playsinline=1`,
  };
}
