import { describe, expect, it } from 'vitest';
import { getFileUrl } from '@/utils/fileUrl';

describe('getFileUrl', () => {
  it('không lặp tiền tố uploads/', () => {
    expect(getFileUrl('avatars/1.jpg')).toBe(getFileUrl('uploads/avatars/1.jpg'));
    expect(getFileUrl('/uploads/avatars/1.jpg')).toMatch(/[^/]\/uploads\/avatars\/1\.jpg$/);
    expect(getFileUrl('avatars/1.jpg')).not.toContain('/api/v1');
  });

  it('giữ nguyên URL tuyệt đối, data: và blob:', () => {
    for (const url of ['https://cdn.test/a.png', 'data:image/png;base64,AAA', 'blob:http://x/1']) {
      expect(getFileUrl(url)).toBe(url);
    }
    expect(getFileUrl('')).toBeNull();
  });
});
