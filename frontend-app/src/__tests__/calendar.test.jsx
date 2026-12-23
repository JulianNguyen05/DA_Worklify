// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addDays, daysBetween, eventEndTime, groupByDay, isDayKey, monthGrid, shiftMonth, todayKey,
} from '@/features/calendar/calendarDates';
import { INTERVIEW_STATUS, eventLink, needsAction } from '@/features/calendar/calendarEvents';
import CalendarView from '@/components/shared/CalendarView';
import calendarService from '@/features/calendar/calendarService';
import { isKnownRoute } from '@/components/shared/ChatWidget/ChatMarkdown';

vi.mock('@/features/calendar/calendarService', () => ({ default: { getEvents: vi.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const interview = (over) => ({
  type: 'INTERVIEW', at: '2026-12-24T09:00:00', jobId: 3, jobTitle: 'Java', withName: 'FinNova', applicationId: 9,
  durationMinutes: 60, interviewMode: 'ONLINE', interviewStatus: 'PROPOSED', ...over,
});
const deadline = (over) => ({ type: 'SAVED_JOB_DEADLINE', at: '2026-12-24T08:00:00', jobId: 4, jobTitle: 'React', withName: 'DataViet', ...over });

describe('tính ngày', () => {
  it('hôm nay theo giờ Việt Nam: 17:00 UTC đã sang ngày mới', () => {
    expect(todayKey(new Date('2026-12-23T16:59:00Z'))).toBe('2026-12-23');
    expect(todayKey(new Date('2026-12-23T17:00:00Z'))).toBe('2026-12-24');
  });

  it('lưới tháng bắt đầu Thứ Hai, đủ tuần, không vượt giới hạn 62 ngày của API', () => {
    const dec = monthGrid('2026-12-23');
    expect([dec[0], dec.at(-1), dec.length]).toEqual(['2026-11-30', '2027-01-03', 35]);
    // Tháng 2/2027 bắt đầu Thứ Hai và có 28 ngày: đúng 4 tuần
    expect(monthGrid('2027-02-10')).toHaveLength(28);
    // Tháng 8/2026 bắt đầu Thứ Bảy: cần 6 tuần
    expect(monthGrid('2026-08-01')).toHaveLength(42);
  });

  it('chuyển tháng qua năm mới và từ ngày 31', () => {
    expect(shiftMonth('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftMonth('2027-01-31', 1)).toBe('2027-02-01');
    expect(shiftMonth('2027-01-15', -1)).toBe('2026-12-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
  });

  it('chỉ nhận ngày có thật từ URL', () => {
    expect(isDayKey('2026-12-31')).toBe(true);
    for (const bad of ['2026-02-30', '2026-13-01', '1990-01-01', 'abc', '', null]) expect(isDayKey(bad)).toBe(false);
  });

  it('trong một ngày phỏng vấn đứng trước hạn nộp dù giờ muộn hơn', () => {
    const late = interview({ at: '2026-12-24T15:00:00', applicationId: 10 });
    expect(groupByDay([deadline(), late, interview()])).toEqual({ '2026-12-24': [interview(), late, deadline()] });
  });

  it('giờ kết thúc, kể cả qua nửa đêm', () => {
    expect(eventEndTime(interview({ durationMinutes: 90 }))).toBe('10:30');
    expect(eventEndTime(interview({ at: '2026-12-24T23:30:00' }))).toBe('00:30');
  });
});

describe('mục trên lịch', () => {
  const now = new Date('2026-12-23T00:00:00Z');

  it('chỉ đánh dấu cần xử lý cho người đang phải trả lời, khi lịch chưa qua', () => {
    expect(needsAction(interview(), 'CANDIDATE', now)).toBe(true);
    expect(needsAction(interview(), 'EMPLOYER', now)).toBe(false);
    const change = interview({ interviewStatus: 'CHANGE_REQUESTED' });
    expect(needsAction(change, 'CANDIDATE', now)).toBe(false);
    expect(needsAction(change, 'EMPLOYER', now)).toBe(true);
    expect(needsAction(interview({ at: '2026-12-20T09:00:00' }), 'CANDIDATE', now)).toBe(false);
    expect(needsAction(deadline(), 'CANDIDATE', now)).toBe(false);
  });

  it('mỗi trạng thái phỏng vấn có màu và biểu tượng riêng', () => {
    for (const statuses of Object.values(INTERVIEW_STATUS)) {
      const list = Object.values(statuses);
      expect(new Set(list.map((s) => s.solid)).size).toBe(list.length);
      expect(new Set(list.map((s) => s.icon)).size).toBe(list.length);
    }
  });

  it('mở đúng trang theo vai trò', () => {
    expect(eventLink(interview(), 'CANDIDATE')).toBe('/candidate/applications?application=9');
    expect(eventLink(interview(), 'EMPLOYER')).toBe('/employer/applications/9');
    expect(eventLink(deadline(), 'CANDIDATE')).toBe('/jobs/4');
    expect(eventLink(deadline({ type: 'JOB_DEADLINE' }), 'EMPLOYER')).toBe('/employer/jobs/edit/4');
  });

  it('chatbot được dẫn tới trang Lịch của cả hai vai trò', () => {
    expect(isKnownRoute('/candidate/calendar')).toBe(true);
    expect(isKnownRoute('/employer/calendar')).toBe(true);
  });
});

describe('CalendarView', () => {
  let container;
  let root;
  const open = async (url, role = 'CANDIDATE') => {
    const router = createMemoryRouter([{ path: '/', element: <CalendarView role={role} /> }], { initialEntries: [url] });
    await act(async () => root.render(<RouterProvider router={router} />));
    return router;
  };
  const cell = (text) => container.querySelector(`button[aria-label*="${text}"]`);

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-23T03:00:00Z'), toFake: ['Date'] });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    calendarService.getEvents.mockResolvedValue({ data: [deadline(), interview()] });
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('tải đúng khoảng của lưới tháng, nêu lịch hẹn gần nhất và chọn được ngày', async () => {
    const router = await open('/');
    expect(calendarService.getEvents).toHaveBeenCalledWith('2026-11-30', '2027-01-03');
    expect(calendarService.getEvents).toHaveBeenCalledWith('2026-12-23', '2027-01-22');
    expect(container.querySelector('[aria-label="Phỏng vấn tiếp theo"]').textContent).toContain('Cần bạn xác nhận');

    const target = cell('24 tháng 12');
    expect(target.getAttribute('aria-label')).toContain('1 lịch phỏng vấn, 1 hạn nộp');
    await act(async () => target.click());
    expect(router.state.location.search).toBe('?day=2026-12-24');
    expect(cell('24 tháng 12').getAttribute('aria-pressed')).toBe('true');
  });

  it('nhãn "cần xử lý" đưa tới đúng ngày của lịch xin đổi, không phải buổi phỏng vấn gần nhất', async () => {
    calendarService.getEvents.mockResolvedValue({ data: [
      interview({ interviewStatus: 'CONFIRMED' }),
      interview({ at: '2026-12-31T10:00:00', applicationId: 11, interviewStatus: 'CHANGE_REQUESTED' }),
    ] });
    const router = await open('/', 'EMPLOYER');
    const badge = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('1 lịch hẹn cần bạn xử lý'));
    await act(async () => badge.click());
    expect(router.state.location.search).toBe('?day=2026-12-31');
  });

  it('sang tháng sau thì tải tháng đó, tham số ngày sai thì về hôm nay', async () => {
    const router = await open('/?day=2026-99-99');
    expect(cell('23 tháng 12').getAttribute('aria-pressed')).toBe('true');
    await act(async () => container.querySelector('button[aria-label="Tháng sau"]').click());
    expect(router.state.location.search).toBe('?day=2027-01-01');
    expect(calendarService.getEvents).toHaveBeenLastCalledWith('2026-12-28', '2027-01-31');
  });

  it('lỗi tải thì báo và thử lại được', async () => {
    calendarService.getEvents.mockRejectedValue({});
    await open('/');
    const alerts = container.querySelectorAll('[role=alert]');
    expect(alerts).toHaveLength(2);
    calendarService.getEvents.mockResolvedValue({ data: [] });
    await act(async () => alerts[0].querySelector('button').click());
    expect(container.querySelectorAll('[role=alert]')).toHaveLength(1);
  });
});
