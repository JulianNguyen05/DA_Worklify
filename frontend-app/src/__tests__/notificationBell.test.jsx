// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import NotificationBell from '@/components/layout/NotificationBell';
import notificationService from '@/features/notification/notificationService';
import { getRole } from '@/features/auth/session';

vi.mock('@/features/notification/notificationService', () => ({
  default: { list: vi.fn(), unreadCount: vi.fn(), markRead: vi.fn(), markAllRead: vi.fn() },
}));
vi.mock('@/features/auth/session', () => ({ getRole: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const item = (id, read) => ({ id, title: `Tin ${id}`, message: 'Nội dung', link: '/den-day', createdAt: '2026-12-23T10:00:00', read });
let container;
let root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  getRole.mockReturnValue('CANDIDATE');
  notificationService.unreadCount.mockResolvedValue({ data: 2 });
  notificationService.list.mockResolvedValue({ data: { content: [item(2, false), item(1, true)], totalPages: 1 } });
  notificationService.markRead.mockResolvedValue({});
  notificationService.markAllRead.mockResolvedValue({});
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.clearAllMocks();
  vi.useRealTimers();
});

const render = () => act(async () => root.render(
  <MemoryRouter>
    <NotificationBell />
    <Routes><Route path="/den-day" element={<p>Đã tới</p>} /><Route path="*" element={null} /></Routes>
  </MemoryRouter>,
));
const button = (text) => [...container.querySelectorAll('button')].find((b) => b.textContent.includes(text));
const click = (el) => act(async () => el.click());

describe('NotificationBell', () => {
  it('không hiện và không gọi API với admin', async () => {
    getRole.mockReturnValue('ADMIN');
    await render();
    expect(container.querySelector('button')).toBeNull();
    expect(notificationService.unreadCount).not.toHaveBeenCalled();
  });

  it('bấm thông báo chưa đọc: đánh dấu đã đọc, giảm số và chuyển trang', async () => {
    await render();
    const bell = container.querySelector('button');
    expect(bell.textContent).toBe('2');
    await click(bell);
    await click(button('Tin 2'));
    expect(notificationService.markRead).toHaveBeenCalledWith(2);
    expect(bell.textContent).toBe('1');
    expect(container.textContent).toContain('Đã tới');
  });

  it('đánh dấu tất cả đã đọc thì hết số', async () => {
    await render();
    const bell = container.querySelector('button');
    await click(bell);
    await click(button('Đánh dấu tất cả'));
    expect(bell.textContent).toBe('');
  });

  it('lỗi tải thì cho thử lại', async () => {
    notificationService.list.mockRejectedValueOnce(new Error('mạng'));
    await render();
    await click(container.querySelector('button'));
    expect(container.textContent).toContain('Không tải được thông báo.');
    await click(button('Thử lại'));
    expect(container.textContent).toContain('Tin 2');
  });

  it('hỏi lại số chưa đọc mỗi 30 giây', async () => {
    vi.useFakeTimers();
    await render();
    notificationService.unreadCount.mockResolvedValue({ data: 5 });
    await act(async () => vi.advanceTimersByTimeAsync(30000));
    expect(container.querySelector('button').textContent).toBe('5');
  });
});
