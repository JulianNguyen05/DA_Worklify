import { describe, expect, it, vi } from 'vitest';
import { fetchAllPages } from '@/utils/fetchAllPages';

describe('fetchAllPages', () => {
  it('gọi lần lượt các trang tới hết và gộp content', async () => {
    const pages = [[1, 2], [3, 4], [5]];
    const fetchPage = vi.fn(async (page) => ({ content: pages[page], totalPages: 3 }));
    expect(await fetchAllPages(fetchPage, { size: 2 })).toEqual([1, 2, 3, 4, 5]);
    expect(fetchPage.mock.calls).toEqual([[0, 2], [1, 2], [2, 2]]);
  });

  it('dừng khi trang rỗng hoặc chạm maxPages', async () => {
    expect(await fetchAllPages(async () => ({ content: [], totalPages: 9 }))).toEqual([]);
    const fetchPage = vi.fn(async () => ({ content: [1], totalPages: 1000 }));
    expect(await fetchAllPages(fetchPage, { maxPages: 3 })).toEqual([1, 1, 1]);
  });
});
