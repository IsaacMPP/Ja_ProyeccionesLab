import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fingerprintCatalog } from '../src/main/catalogFingerprints';
import { uniqueCatalog, repeatedNames } from '../src/shared/catalogDedupe';
describe('catalog duplicates', () => {
  it('hides identical copies but preserves distinct content and original IDs', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-dedupe-'));
    try {
      const entries = [{id:'a', name:'video.avi', file:path.join(dir,'a.avi')},{id:'b',name:'copy.avi',file:path.join(dir,'b.avi')},{id:'c',name:'video.avi',file:path.join(dir,'c.avi')}];
      fs.writeFileSync(entries[0].file,'123');
      fs.writeFileSync(entries[1].file,'123');
      fs.writeFileSync(entries[2].file,'456');
      const indexed = await fingerprintCatalog(entries, entry => entry.file);
      expect(uniqueCatalog(indexed).map(entry => entry.id)).toEqual(['a','c']);
      expect(repeatedNames(uniqueCatalog(indexed), entry => entry.name).has('video.avi')).toBe(true);
      expect(indexed).toHaveLength(3);
    } finally { fs.rmSync(dir,{recursive:true,force:true}); }
  });
});
