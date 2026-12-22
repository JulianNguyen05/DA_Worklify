// @vitest-environment jsdom
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Button from '@/components/common/Button';
import Toast from '@/components/common/Toast';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;
beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

describe('Button', () => {
  it('đang tải thì bị khoá dù trang truyền disabled={false}', () => {
    act(() => root.render(<Button isLoading disabled={false}>Lưu</Button>));
    expect(container.querySelector('button').disabled).toBe(true);
  });

  it('nhận disabled của trang khi không tải', () => {
    act(() => root.render(<Button disabled>Lưu</Button>));
    expect(container.querySelector('button').disabled).toBe(true);
    act(() => root.render(<Button>Lưu</Button>));
    expect(container.querySelector('button').disabled).toBe(false);
  });
});

describe('Toast', () => {
  it('tự đóng sau 3 giây dù trang render lại với onClose inline', () => {
    vi.useFakeTimers();
    const closed = vi.fn();
    let rerender;
    function Page() {
      const [tick, setTick] = useState(0);
      rerender = () => setTick((t) => t + 1);
      return <Toast message={`Đã lưu ${tick >= 0 ? '' : tick}`.trim()} onClose={() => closed()} />;
    }
    act(() => root.render(<Page />));
    // Render lại mỗi giây (onClose là hàm mới mỗi lần) — trước đây hẹn giờ bị đặt lại liên tục
    for (let i = 0; i < 4; i += 1) {
      act(() => { vi.advanceTimersByTime(1000); rerender(); });
    }
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('đổi nội dung thì đếm lại từ đầu', () => {
    vi.useFakeTimers();
    const closed = vi.fn();
    act(() => root.render(<Toast message="A" onClose={() => closed()} />));
    act(() => vi.advanceTimersByTime(2000));
    act(() => root.render(<Toast message="B" onClose={() => closed()} />));
    act(() => vi.advanceTimersByTime(2000));
    expect(closed).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1000));
    expect(closed).toHaveBeenCalledTimes(1);
  });
});
