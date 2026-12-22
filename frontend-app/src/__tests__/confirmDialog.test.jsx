// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { confirmDialog, ConfirmDialogHost } from '@/components/common/ConfirmDialog';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;
beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<ConfirmDialogHost />));
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const dialogButtons = () => [...document.querySelectorAll('[role="dialog"] button')];
const buttonWithText = (text) => dialogButtons().find((b) => b.textContent === text);

describe('confirmDialog', () => {
  it('bấm nút xác nhận thì trả true và đóng hộp thoại', async () => {
    let result;
    act(() => { confirmDialog({ message: 'Xóa CV này?', confirmText: 'Xóa', danger: true }).then((v) => { result = v; }); });
    expect(document.body.textContent).toContain('Xóa CV này?');
    await act(async () => buttonWithText('Xóa').click());
    expect(result).toBe(true);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('bấm Huỷ hoặc Esc thì trả false', async () => {
    let first;
    act(() => { confirmDialog('Đóng tin?').then((v) => { first = v; }); });
    await act(async () => buttonWithText('Huỷ').click());
    expect(first).toBe(false);

    let second;
    act(() => { confirmDialog('Đóng tin?').then((v) => { second = v; }); });
    await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(second).toBe(false);
  });

  it('mở hộp thoại mới khi hộp cũ chưa trả lời thì hộp cũ coi như huỷ', async () => {
    let first;
    act(() => { confirmDialog('Câu một').then((v) => { first = v; }); });
    let second;
    await act(async () => { confirmDialog('Câu hai').then((v) => { second = v; }); });
    expect(first).toBe(false);
    expect(document.body.textContent).toContain('Câu hai');
    await act(async () => buttonWithText('Đồng ý').click());
    expect(second).toBe(true);
  });
});
