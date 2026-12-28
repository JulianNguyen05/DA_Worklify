// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ApplicationBoard, { hitLane } from '@/pages/employer/ApplicationListPage/ApplicationBoard';
import { initialsOf, toneOf } from '@/components/common/Avatar';

const board = (applications) => {
  const html = renderToStaticMarkup(
    <MemoryRouter><ApplicationBoard applications={applications} scoreOf={() => undefined} busyId={null} onMove={() => {}} /></MemoryRouter>,
  );
  const root = document.createElement('div');
  root.innerHTML = html;
  return Object.fromEntries([...root.querySelectorAll('section')].map((s) => [s.getAttribute('aria-label'), s]));
};

describe('ApplicationBoard', () => {
  const app = (id, status) => ({ id, status, candidateName: `Ứng viên ${id}`, appliedAt: '2026-12-01T08:00:00' });

  it('xếp hồ sơ vào đúng cột, nhận và từ chối nằm chung cột Kết quả', () => {
    const columns = board([app(1, 'PENDING'), app(2, 'ACCEPTED'), app(3, 'REJECTED')]);
    expect(Object.keys(columns)).toEqual(['Chờ duyệt', 'Đã xem', 'Phỏng vấn', 'Kết quả']);
    expect(columns['Chờ duyệt'].textContent).toContain('Ứng viên 1');
    expect(columns['Kết quả'].textContent).toContain('Ứng viên 2');
    expect(columns['Kết quả'].textContent).toContain('Ứng viên 3');
    expect(columns['Đã xem'].textContent).toContain('Chưa có hồ sơ');
  });

  it('hồ sơ đã có kết quả thì không kéo được nữa', () => {
    const columns = board([app(1, 'PENDING'), app(2, 'ACCEPTED')]);
    expect(columns['Chờ duyệt'].querySelectorAll('button')).toHaveLength(1);
    expect(columns['Kết quả'].querySelectorAll('button')).toHaveLength(0);
  });
});

describe('hitLane', () => {
  const rect = (left) => ({ left, top: 0, right: left + 100, bottom: 100, width: 100, height: 100 });
  const args = (pointerCoordinates) => ({
    active: { id: 1 },
    collisionRect: rect(150), // thẻ đang đè một phần lên ô "Bị từ chối"
    droppableContainers: [{ id: 'REJECTED' }],
    droppableRects: new Map([['REJECTED', rect(200)]]),
    pointerCoordinates,
  });

  it('thả bằng chuột vào chỗ không cho phép thì không rơi sang ô bên cạnh', () => {
    expect(hitLane(args({ x: 160, y: 50 }))).toEqual([]);
    expect(hitLane(args({ x: 250, y: 50 })).map((c) => c.id)).toEqual(['REJECTED']);
  });

  it('bàn phím không có con trỏ: tính theo khung thẻ', () => {
    expect(hitLane(args(null)).map((c) => c.id)).toEqual(['REJECTED']);
  });
});

describe('Avatar khi không có ảnh', () => {
  it('công ty lấy hai chữ đầu, người lấy một chữ', () => {
    expect(initialsOf('Sun Bay Hotels & Resorts', true)).toBe('SB');
    expect(initialsOf('Đại Phát', true)).toBe('ĐP');
    expect(initialsOf('Minh Nguyen', false)).toBe('M');
    expect(initialsOf('  ', true)).toBe('?');
  });

  it('cùng tên luôn cùng màu, nhiều tên thì ra nhiều màu', () => {
    expect(toneOf('FinNova')).toBe(toneOf('FinNova'));
    const names = ['FinNova', 'DataViet', 'Sao Mai', 'CloudPeak', 'MedLink', 'GreenRoute', 'An Cu', 'NexaCode'];
    expect(new Set(names.map(toneOf)).size).toBeGreaterThan(3);
  });
});
