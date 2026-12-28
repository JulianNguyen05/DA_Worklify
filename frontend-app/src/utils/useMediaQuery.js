import { useSyncExternalStore } from 'react';

/** true khi màn hình khớp media query, tự cập nhật khi đổi kích thước. Không có matchMedia (test) thì là false. */
export default function useMediaQuery(query) {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia?.(query);
      media?.addEventListener('change', notify);
      return () => media?.removeEventListener('change', notify);
    },
    () => Boolean(window.matchMedia?.(query)?.matches),
  );
}
