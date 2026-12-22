// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { filterCvStyle, sanitizeCvHtml } from '@/components/cv-builder/shared/safeText';
import { avatarSrc, DEFAULT_AVATAR_URL } from '@/components/cv-builder/shared/defaultAvatar';
import { getFileUrl } from '@/utils/fileUrl';
import { safeUrl } from '@/utils/safeUrl';

describe('sanitizeCvHtml', () => {
  it('bỏ thẻ gây request ra ngoài (img, iframe, svg, style...)', () => {
    const out = sanitizeCvHtml(
      'A<img src="http://backend-ml:8000/health"><iframe src="http://x"></iframe>'
      + '<svg><image href="http://x"/></svg><style>body{background:url(http://x)}</style>'
      + '<link rel="stylesheet" href="http://x"><video src="http://x"></video>B',
    );
    expect(out).toBe('AB');
    expect(out).not.toMatch(/http/);
  });

  it('bỏ thuộc tính on*, src và link javascript:', () => {
    const out = sanitizeCvHtml('<span onclick="alert(1)" src="http://x">x</span><a href="javascript:alert(1)">y</a>');
    expect(out).toBe('<span>x</span><a>y</a>');
  });

  it('giữ định dạng chữ do trình soạn thảo tạo ra', () => {
    const html = '<b>Đậm</b> <i>nghiêng</i> <u>gạch</u><br><ul><li>một</li></ul>'
      + '<div style="text-align: center">giữa</div><font color="#2563eb">xanh</font>'
      + '<span style="font-size: 18px">to</span><a href="https://worklify.vn">link</a>';
    expect(sanitizeCvHtml(html)).toBe(html);
  });

  it('lọc style: bỏ url(), thuộc tính bố cục / ảnh nền', () => {
    const out = sanitizeCvHtml('<span style="color: red; background-image: url(http://x); position: fixed">a</span>'
      + '<span style="background: url(http://x)">b</span>');
    expect(out).toBe('<span style="color: red">a</span><span>b</span>');
  });

  it('giá trị rỗng / không phải chuỗi', () => {
    expect(sanitizeCvHtml(null)).toBe('');
    expect(sanitizeCvHtml(undefined)).toBe('');
    expect(sanitizeCvHtml({ a: 1 })).toBe('');
    expect(sanitizeCvHtml(2024)).toBe('2024');
  });
});

describe('filterCvStyle', () => {
  it('giữ màu rgb() và cỡ chữ, bỏ expression/var', () => {
    expect(filterCvStyle('color: rgb(37, 99, 235); font-size: 14px')).toBe('color: rgb(37, 99, 235); font-size: 14px');
    expect(filterCvStyle('color: expression(alert(1))')).toBe('');
    expect(filterCvStyle('color: var(--x)')).toBe('');
  });
});

describe('avatarSrc', () => {
  it('chỉ nhận ảnh trong /uploads/ của backend, data:image và blob:', () => {
    expect(avatarSrc('avatars/1.jpg')).toBe(getFileUrl('avatars/1.jpg'));
    expect(avatarSrc('data:image/png;base64,AAAA')).toBe('data:image/png;base64,AAAA');
    expect(avatarSrc('http://backend-ml:8000/health')).toBe(DEFAULT_AVATAR_URL);
    expect(avatarSrc('data:text/html,<script>')).toBe(DEFAULT_AVATAR_URL);
    expect(avatarSrc('')).toBe(DEFAULT_AVATAR_URL);
  });
});

describe('safeUrl', () => {
  it('nhận http/https, tự thêm https:// khi thiếu giao thức', () => {
    expect(safeUrl('https://worklify.vn/a')).toBe('https://worklify.vn/a');
    expect(safeUrl('http://worklify.vn')).toBe('http://worklify.vn/');
    expect(safeUrl('worklify.vn')).toBe('https://worklify.vn/');
    expect(safeUrl('worklify.vn:8080/jobs')).toBe('https://worklify.vn:8080/jobs');
  });

  it('chặn javascript:, data:... và giá trị rỗng', () => {
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('JavaScript:alert(1)')).toBeNull();
    expect(safeUrl(' javascript:alert(1)')).toBeNull();
    expect(safeUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeUrl('')).toBeNull();
    expect(safeUrl(null)).toBeNull();
  });
});
