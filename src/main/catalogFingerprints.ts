import fs from 'node:fs';
import { createHash } from 'node:crypto';

const cache = new Map<string, { stamp: string; hash: string }>();

// Only hash files whose sizes collide. Read streams keep large videos out of RAM.
export async function fingerprintCatalog<T extends object>(
  entries: T[], resolvePath: (entry: T) => string | undefined
): Promise<(T & { contentHash?: string })[]> {
  const groups = new Map<number, { index: number; file: string; stamp: string }[]>();
  const result = entries.map(entry => ({ ...entry, contentHash: undefined } as T & { contentHash?: string }));
  for (let index = 0; index < entries.length; index++) {
    try {
      const candidate = resolvePath(entries[index]);
      if (!candidate) continue;
      const file = await fs.promises.realpath(candidate);
      const stat = await fs.promises.stat(file);
      if (!stat.isFile()) continue;
      const stamp = [stat.size, stat.mtimeMs, stat.ctimeMs].join(':');
      const group = groups.get(stat.size) || [];
      group.push({ index, file, stamp });
      groups.set(stat.size, group);
    } catch { /* unavailable file: do not hide it */ }
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    for (const { index, file, stamp } of group) {
      try {
        let current = cache.get(file);
        if (!current || current.stamp !== stamp) {
          const hash = createHash('sha256');
          for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
          const stat = await fs.promises.stat(file);
          if ([stat.size, stat.mtimeMs, stat.ctimeMs].join(':') !== stamp) continue;
          current = { stamp, hash: hash.digest('hex') };
          if (cache.size >= 10000) cache.delete(cache.keys().next().value!);
          cache.set(file, current);
        }
        result[index] = { ...result[index], contentHash: current.hash };
      } catch { /* unreadable files remain distinct */ }
    }
  }
  return result;
}
