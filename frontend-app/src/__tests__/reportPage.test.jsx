// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { changePercent, presetRange } from '@/pages/admin/ReportExportPage/reportPeriods';
import ReportExportPage from '@/pages/admin/ReportExportPage';
import adminService from '@/features/admin/adminService';

vi.mock('@/features/admin/adminService', () => ({ default: { getReport: vi.fn(), getReportOverview: vi.fn() } }));

describe('khoảng ngày chọn nhanh', () => {
  it('tính cả hôm nay và đúng qua năm mới', () => {
    expect(presetRange('7D', '2027-01-03')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
    expect(presetRange('THIS_MONTH', '2027-01-03')).toEqual({ from: '2027-01-01', to: '2027-01-03' });
    expect(presetRange('LAST_MONTH', '2027-01-03')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(presetRange('LAST_MONTH', '2027-03-31')).toEqual({ from: '2027-02-01', to: '2027-02-28' });
  });

  it('không tính phần trăm khi kỳ trước bằng 0', () => {
    expect(changePercent(5, 0)).toBeNull();
    expect(changePercent(15, 10)).toBe(50);
    expect(changePercent(0, 10)).toBe(-100);
  });
});

describe('trang Báo cáo & thống kê', () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  let root;
  let box;
  const overview = {
    from: '2026-12-01', to: '2026-12-02', previousFrom: '2026-11-29', previousTo: '2026-11-30', interval: 'DAY',
    totals: { users: 3, jobs: 0, applications: 4, revenue: 599000 },
    previous: { users: 2, jobs: 0, applications: 0, revenue: 1198000 },
    buckets: [{ from: '2026-12-01', to: '2026-12-01', users: 3, jobs: 0, applications: 4, revenue: 599000 }],
    applicationProgress: { total: 4, viewed: 3, interviewed: 2, accepted: 1, rejected: 1, withdrawn: 1 },
    revenueByPlan: [{ role: 'EMPLOYER', tier: 'PRO', payments: 1, amount: 599000 }],
    topCompanies: [{ name: 'FinNova', value: 4 }],
    topIndustries: [{ name: null, value: 4 }],
  };
  const button = (text) => [...box.querySelectorAll('button')].find((b) => b.textContent.includes(text));
  const click = (el) => act(async () => el.click());

  beforeEach(async () => {
    adminService.getReportOverview.mockResolvedValue({ data: overview });
    adminService.getReport.mockImplementation(async (type) => ({ data: {
      type, from: '2026-12-01', to: '2026-12-02', total: 1, byStatus: {},
      rows: [{ id: 7, email: 'hr@x.test', amount: 599000, tier: 'PRO', months: 1 }],
    } }));
    box = document.body.appendChild(document.createElement('div'));
    root = createRoot(box);
    await act(async () => root.render(<ReportExportPage />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    box.remove();
    vi.clearAllMocks();
  });

  it('mở ra là có số liệu, so với kỳ trước', () => {
    expect(adminService.getReportOverview).toHaveBeenCalledTimes(1);
    expect(button('Tài khoản mới').textContent).toContain('+50%');
    expect(button('Đơn ứng tuyển').textContent).toContain('Kỳ trước chưa có');
    expect(box.textContent).toContain('3/4 đơn');
    expect(box.textContent).toContain('Chưa phân loại');
  });

  it('đổi khoảng ngày thì tải lại cả tổng quan lẫn danh sách', async () => {
    await click(button('7 ngày'));
    const { from, to } = presetRange('7D');
    expect(adminService.getReportOverview).toHaveBeenLastCalledWith(from, to);
    expect(adminService.getReport).toHaveBeenLastCalledWith('APPLICATIONS', from, to);
  });

  it('danh sách doanh thu có tổng tiền', async () => {
    const tabs = [...box.querySelectorAll('button')].filter((b) => b.textContent === 'Doanh thu');
    await click(tabs[tabs.length - 1]);
    expect(adminService.getReport.mock.lastCall[0]).toBe('REVENUE');
    expect(box.textContent).toContain('Tổng tiền: 599.000đ');
  });
});
