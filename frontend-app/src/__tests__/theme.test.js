import { describe, expect, it } from 'vitest';
import { normalizeTheme, resolveTheme } from '@/theme';

describe('theme', () => {
  it('giá trị lạ hoặc rỗng thì theo hệ thống', () => {
    expect(normalizeTheme(null)).toBe('system');
    expect(normalizeTheme('blue')).toBe('system');
    expect(normalizeTheme('dark')).toBe('dark');
  });

  it('chọn cố định thì bỏ qua hệ thống', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('theo hệ thống thì đọc prefers-color-scheme', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme(undefined, true)).toBe('dark');
  });
});
