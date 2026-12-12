// Display-only deduplication: never remove database IDs used by programs.
export function uniqueCatalog<T extends { id: string; contentHash?: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter(item => {
    const key = item.contentHash ? 'sha256:' + item.contentHash : 'id:' + item.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export function repeatedNames<T>(items: T[], name: (item: T) => string): Set<string> {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const item of items) {
    const key = name(item).trim().toLowerCase();
    if (seen.has(key)) repeated.add(key);
    seen.add(key);
  }
  return repeated;
}
