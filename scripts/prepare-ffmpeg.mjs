import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
const checksums = {
  "darwin-arm64.LICENSE": "cb48bf09a11f5fb576cddb0431c8f5ed0a60157a9ec942adffc13907cbe083f2",
  "darwin-arm64.README": "05ba4b92c96605434b1aaae3eedf5a2c280c9607bf78ffca9a5b536d9af2dc6a",
  "darwin-x64.LICENSE": "2e1d16c72fd74e12063776371da757322f8b77589386532f4fd8634bde7de1af",
  "darwin-x64.README": "e88a0325f8e5b75210355e37341824f074d3cd82def2125be54c914b62848a36",
  "ffmpeg-darwin-arm64": "a90e3db6a3fd35f6074b013f948b1aa45b31c6375489d39e572bea3f18336584",
  "ffmpeg-darwin-x64": "ebdddc936f61e14049a2d4b549a412b8a40deeff6540e58a9f2a2da9e6b18894",
  "ffmpeg-win32-x64": "04e1307997530f9cf2fe35cba2ca7e8875ca91da02f89d6c7243df819c94ad00",
  "win32-x64.LICENSE": "8ceb4b9ee5adedde47b31e975c1d90c73ad27b6b165a1dcd80c7c545eb65b903",
  "win32-x64.README": "a636a7183c58006351acbaf35303c0ed85c6e1320fd4e80de453ba6157de6311"
};
const base = 'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/';
const platform = process.argv[2];
const targets = platform === 'mac' ? ['darwin-arm64', 'darwin-x64'] : platform === 'win' ? ['win32-x64'] : [];
if (!targets.length) throw new Error('Specify mac or win');
const root = path.resolve('resources/ffmpeg');
await fs.rm(root, { recursive: true, force: true });
for (const target of targets) {
  const dir = path.join(root, target);
  await fs.mkdir(dir, { recursive: true });
  for (const [asset, name] of [['ffmpeg-' + target, target.startsWith('win') ? 'ffmpeg.exe' : 'ffmpeg'], [target + '.LICENSE', 'LICENSE'], [target + '.README', 'README']]) {
    const response = await fetch(base + asset, {signal: AbortSignal.timeout(180000)});
    if (!response.ok) throw new Error('Download failed: ' + asset + ' ' + response.status);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (createHash('sha256').update(bytes).digest('hex') !== checksums[asset]) throw new Error('Checksum mismatch: ' + asset);
    await fs.writeFile(path.join(dir, name), bytes, {mode: name.startsWith('ffmpeg') ? 0o755 : 0o644});
  }
}
await fs.writeFile(path.join(root,'SOURCE.txt'), 'FFmpeg binaries and build information: https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1\nSource and build scripts: https://github.com/eugeneware/ffmpeg-static/tree/b6.1.1\nFFmpeg source: https://ffmpeg.org/download.html\nSee per-platform license and README.\n');
