// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import InterviewReply from '@/components/shared/InterviewReply';
import InterviewFormModal, { toVnInput } from '@/components/shared/InterviewFormModal';
import interviewService from '@/features/interview/interviewService';

vi.mock('@/features/interview/interviewService', () => ({ default: { schedule: vi.fn(), respond: vi.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const future = toVnInput(new Date(Date.now() + 3 * 86400000));
const past = toVnInput(new Date(Date.now() - 86400000));
const app = (interview, status = 'INTERVIEW_SCHEDULED') => ({
  id: 5, status,
  interview: { scheduledAt: future, durationMinutes: 60, mode: 'ONLINE', location: 'https://meet.example.com/a', status: 'PROPOSED', revision: 4, ...interview },
});
let container;
let root;
const render = (el) => act(async () => root.render(el));
const button = (text) => [...document.querySelectorAll('button')].find((b) => b.textContent.includes(text));

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.clearAllMocks();
});

describe('InterviewReply', () => {
  it('xác nhận gửi đúng bản lịch đang xem', async () => {
    const updated = { id: 5 };
    interviewService.respond.mockResolvedValue({ data: updated });
    const onUpdated = vi.fn();
    await render(<InterviewReply application={app()} onUpdated={onUpdated} />);
    await act(async () => button('Xác nhận tham gia').click());
    expect(interviewService.respond).toHaveBeenCalledWith(5, { action: 'CONFIRM', revision: 4, message: null });
    expect(onUpdated).toHaveBeenCalledWith(updated);
  });

  it('đã xác nhận thì chỉ còn xin đổi lịch, đã xin đổi hoặc lịch đã qua thì không còn nút', async () => {
    await render(<InterviewReply application={app({ status: 'CONFIRMED' })} onUpdated={vi.fn()} />);
    expect(button('Xác nhận tham gia')).toBeUndefined();
    expect(button('Xin đổi lịch')).toBeDefined();
    for (const a of [app({ status: 'CHANGE_REQUESTED' }), app({ scheduledAt: past }), app({}, 'REJECTED')]) {
      await render(<InterviewReply application={a} onUpdated={vi.fn()} />);
      expect(document.querySelectorAll('button')).toHaveLength(0);
    }
  });
});

describe('InterviewFormModal', () => {
  it('sửa lịch: điền sẵn dữ liệu cũ và gửi giờ Việt Nam nguyên văn', async () => {
    interviewService.schedule.mockResolvedValue({ data: { id: 5 } });
    const onSaved = vi.fn();
    await render(<InterviewFormModal companyId={2} application={app()} onClose={vi.fn()} onSaved={onSaved} />);
    await act(async () => document.querySelector('#interview-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(interviewService.schedule).toHaveBeenCalledWith(2, 5, {
      scheduledAt: future, durationMinutes: 60, mode: 'ONLINE', location: 'https://meet.example.com/a', note: null,
    });
    expect(onSaved).toHaveBeenCalled();
  });

  it('lỗi từ backend hiện trong form', async () => {
    interviewService.schedule.mockRejectedValue({ response: { data: { message: 'Vui lòng đánh dấu đã xem' } } });
    await render(<InterviewFormModal companyId={2} application={{ id: 5 }} onClose={vi.fn()} onSaved={vi.fn()} />);
    await act(async () => document.querySelector('#interview-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(document.querySelector('[role=alert]').textContent).toContain('đã xem');
  });
});
