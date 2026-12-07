import { describe, expect, it } from 'vitest';
import { tx } from '@/i18n';
import en from '@/i18n/en.json';

const placeholders = (s) => (s.match(/\{\{\w+\}\}/g) || []).sort();

describe('i18n', () => {
  it('mặc định là tiếng Việt và thay biến {{...}}', () => {
    expect(tx('Xin chào, {{v0}}', { v0: 'An' })).toBe('Xin chào, An');
    expect(tx('')).toBe('');
  });

  it('mỗi bản dịch tiếng Anh giữ đúng các biến của câu gốc', () => {
    for (const [vi, translated] of Object.entries(en)) {
      expect(placeholders(translated), vi).toEqual(placeholders(vi));
      expect(translated.trim(), vi).not.toBe('');
    }
  });
});
