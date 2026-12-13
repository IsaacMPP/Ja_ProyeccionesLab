import fs from 'node:fs';
import path from 'node:path';

export interface SafePathResult {
  ok: boolean;
  resolvedPath?: string;
  error?: string;
}

/**
 * Resolves a relative path inside an allowed root directory, rejecting:
 * - Path traversal (`..`, absolute paths, drive-letter jumps)
 * - Null bytes
 * - Symlink escapes outside the allowed root (via realpathSync)
 */
export function resolveSafePathWithinRoot(
  rootDir: string,
  relativePath: string
): SafePathResult {
  if (!rootDir || !relativePath) {
    return { ok: false, error: 'Ruta raíz o relativa vacía.' };
  }
  if (relativePath.includes('\0')) {
    return { ok: false, error: 'La ruta contiene caracteres nulos no permitidos.' };
  }
  if (path.isAbsolute(relativePath) || /^[a-zA-Z]:/.test(relativePath)) {
    return { ok: false, error: 'Se requiere una ruta relativa dentro de la biblioteca.' };
  }

  let realRoot: string;
  try {
    realRoot = fs.realpathSync(path.resolve(rootDir));
  } catch {
    return { ok: false, error: 'La carpeta raíz configurada no existe o no es accesible.' };
  }

  const candidate = path.resolve(realRoot, relativePath);
  const relCheck = path.relative(realRoot, candidate);
  if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
    return { ok: false, error: 'Acceso denegado: la ruta sale de la carpeta raíz permitida.' };
  }

  if (!fs.existsSync(candidate)) {
    return { ok: false, error: 'El archivo no existe en la ubicación esperada.' };
  }

  let realCandidate: string;
  try {
    realCandidate = fs.realpathSync(candidate);
  } catch {
    return { ok: false, error: 'No se pudo verificar la ruta real del archivo.' };
  }

  const realRelCheck = path.relative(realRoot, realCandidate);
  if (realRelCheck.startsWith('..') || path.isAbsolute(realRelCheck)) {
    return { ok: false, error: 'Acceso denegado: el enlace simbólico apunta fuera de la carpeta raíz.' };
  }

  try {
    const stat = fs.statSync(realCandidate);
    if (!stat.isFile()) {
      return { ok: false, error: 'La ruta no corresponde a un archivo regular.' };
    }
    fs.accessSync(realCandidate, fs.constants.R_OK);
  } catch {
    return { ok: false, error: 'El archivo no tiene permisos de lectura.' };
  }

  return { ok: true, resolvedPath: realCandidate };
}

/**
 * Validates an explicitly user-selected external file (via OS file dialog).
 * Ensures it exists, is a regular readable file, and has no null bytes.
 */
export function validateExplicitFilePath(filePath: string): SafePathResult {
  if (!filePath || filePath.includes('\0')) {
    return { ok: false, error: 'Ruta de archivo inválida.' };
  }
  try {
    const resolved = fs.realpathSync(path.resolve(filePath));
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) {
      return { ok: false, error: 'La ruta no apunta a un archivo válido.' };
    }
    fs.accessSync(resolved, fs.constants.R_OK);
    return { ok: true, resolvedPath: resolved };
  } catch {
    return { ok: false, error: 'Archivo inexistente o sin permisos de lectura.' };
  }
}

export function isSupportedMediaExtension(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return [
    '.png',
    '.jpg',
    '.jpeg',
    '.webp',
    '.gif',
    '.bmp',
    '.mp4',
    '.m4v',
    '.webm',
    '.mov',
    '.avi',
    '.mkv',
    '.wmv',
    '.mpeg',
    '.mpg',
    '.flv',
    '.mp3',
    '.m4a',
    '.wav',
    '.ogg',
    '.flac',
    '.pdf',
    '.pptx',
    '.ppt',
    '.ppsx',
    '.odp',
  ].includes(ext);
}
