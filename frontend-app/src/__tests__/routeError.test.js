import { describe, expect, it } from 'vitest';
import { classifyRouteError } from '@/components/layout/RouteErrorPage';

describe('classifyRouteError', () => {
  it('404 của router vẫn là trang không tìm thấy', () => {
    const notFound = { status: 404, statusText: 'Not Found', internal: true, data: '' };
    expect(classifyRouteError(notFound)).toBe('notFound');
  });

  it('lỗi tải mã trang sau khi deploy', () => {
    expect(classifyRouteError(new TypeError('Failed to fetch dynamically imported module: /assets/JobsPage-abc.js'))).toBe('chunk');
    expect(classifyRouteError(new TypeError('Importing a module script failed.'))).toBe('chunk');
  });

  it('lỗi render bình thường không bị báo là 404', () => {
    expect(classifyRouteError(new TypeError("Cannot read properties of undefined (reading 'map')"))).toBe('crash');
    expect(classifyRouteError(undefined)).toBe('crash');
  });
});
