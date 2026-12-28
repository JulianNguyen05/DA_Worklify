/** Người dùng tắt chuyển động, hoặc môi trường không có matchMedia (test): bỏ qua hiệu ứng. */
export const prefersReducedMotion = () =>
  typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
