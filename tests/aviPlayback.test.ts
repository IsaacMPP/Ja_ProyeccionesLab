import { describe, it, expect } from 'vitest';
import { isSupportedMediaExtension } from '../src/main/security';
import { detectMediaTypeFromExtension } from '../src/shared/utils';
import { prepareAviForPlayback } from '../src/main/aviPlayback';
describe('AVI compatibility', () => {
  it('accepts AVI regardless of extension case', () => {
    expect(isSupportedMediaExtension('video.AVI')).toBe(true);
    expect(detectMediaTypeFromExtension('.AVI').mediaType).toBe('video');
    expect(detectMediaTypeFromExtension('.avi').mimeType).toBe('video/x-msvideo');
  });
  it('leaves existing MP4 playback unchanged', async () => {
    expect(await prepareAviForPlayback('test.mp4', 'video/mp4', '', '')).toEqual({filePath:'test.mp4',mimeType:'video/mp4'});
  });
});
