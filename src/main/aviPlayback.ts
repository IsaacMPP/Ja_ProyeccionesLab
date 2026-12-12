import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';

type Playable = { filePath: string; mimeType: string };
const pending = new Map<string, Promise<Playable>>();
let queue: Promise<unknown> = Promise.resolve();

async function convert(input: string, output: string, resources: string): Promise<void> {
  const binary = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const candidates = [path.join(resources, 'resources', 'ffmpeg', process.platform + '-' + process.arch, binary), path.join(resources, binary), ...(process.platform === 'darwin' ? ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'] : []), binary];
  const temp = output + '.' + randomUUID() + '.mp4';
  try {
    for (const command of candidates) {
      try {
        await new Promise<void>((resolve, reject) => {
          execFile(command, ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y', '-i', input,
            '-map', '0:v:0', '-map', '0:a:0?', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
            '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p',
            '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', temp],
            { windowsHide: true, timeout: 3600000, maxBuffer: 1024 * 1024 },
            (error) => error ? reject(error) : resolve());
        });
        fs.renameSync(temp, output);
        return;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
    }
    throw new Error('Motor AVI no disponible. Reinstala JA Proyecciones Lab con el instalador actualizado.');
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

export async function prepareAviForPlayback(filePath: string, mimeType: string, userData: string, resources: string): Promise<Playable> {
  if (path.extname(filePath).toLowerCase() !== '.avi') return { filePath, mimeType };
  const stat = fs.statSync(filePath);
  const key = createHash('sha256').update(JSON.stringify([filePath, stat.size, stat.mtimeMs])).digest('hex');
  const folder = path.join(userData, 'avi-cache');
  fs.mkdirSync(folder, { recursive: true });
  const output = path.join(folder, key + '.mp4');
  const result = { filePath: output, mimeType: 'video/mp4' };
  if (fs.existsSync(output) && fs.statSync(output).size > 0) return result;
  const existing = pending.get(output);
  if (existing) return existing;
  const task = queue.then(async () => {
    await convert(filePath, output, resources);
    return result;
  });
  queue = task.catch(() => {});
  pending.set(output, task);
  try { return await task; } finally { pending.delete(output); }
}
