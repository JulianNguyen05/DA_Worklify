import React, { useEffect, useRef } from 'react';
import { useTheme } from '@/theme';
import { prefersReducedMotion } from '@/utils/motion';
import { FRAGMENT, VERTEX } from './threadShader';

const SEGMENTS = 88;
const UNIFORMS = ['uSize', 'uTime', 'uGrow', 'uRows', 'uTwist', 'uTight', 'uPinch', 'uFan', 'uGrid', 'uHub', 'uLink', 'uWidth', 'uWarm', 'uCool', 'uAlpha', 'uGlow'];
// packed: bớt sáng khi sợi dồn thành bó (nền tối cộng sáng nên dễ cháy trắng)
const PALETTE = {
  light: { warm: [1, 0.36, 0.12], cool: [0.1, 0.24, 0.96], alpha: 0.62, packed: 0, glow: 0 },
  dark: { warm: [1, 0.5, 0.26], cool: [0.36, 0.5, 1], alpha: 0.5, packed: 0.68, glow: 1 },
};

/** Giả ngẫu nhiên cố định: mỗi lần mở trang chùm sợi giống nhau. */
const random = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function createRenderer(canvas, count) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (import.meta.env.DEV) console.warn('[threads]', gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);

  const strip = new Float32Array((SEGMENTS + 1) * 4);
  for (let i = 0; i <= SEGMENTS; i++) strip.set([i / SEGMENTS, -1, i / SEGMENTS, 1], i * 4);
  const strands = new Float32Array(count * 5);
  for (let i = 0; i < count; i++) strands.set([random(i), random(i + 0.31), random(i + 0.57), random(i + 0.83), i % 5], i * 5);
  const attribute = (name, size, stride, offset, divisor) => {
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride, offset);
    gl.vertexAttribDivisor(at, divisor);
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, strip, gl.STATIC_DRAW);
  attribute('aStrip', 2, 0, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, strands, gl.STATIC_DRAW);
  attribute('aSeed', 4, 20, 0, 1);
  attribute('aGroup', 1, 20, 16, 1);
  const u = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    draw(view, look, time) {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.75);
      const w = Math.round(width * ratio);
      const h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.uSize, width, height);
      gl.uniform1f(u.uTime, time);
      gl.uniform1f(u.uGrow, view.grow);
      gl.uniform1f(u.uRows, view.rows);
      gl.uniform1f(u.uTwist, view.twist);
      gl.uniform1f(u.uTight, view.tight);
      gl.uniform2f(u.uPinch, ...view.pinch);
      gl.uniform4f(u.uFan, ...view.fan);
      gl.uniform4f(u.uGrid, ...view.grid);
      gl.uniform2f(u.uHub, ...view.hub);
      gl.uniform1fv(u.uLink, view.links);
      gl.uniform1f(u.uWidth, view.width);
      gl.uniform3f(u.uWarm, ...look.warm);
      gl.uniform3f(u.uCool, ...look.cool);
      gl.uniform1f(u.uAlpha, look.alpha * (1 - look.packed * view.rows));
      gl.uniform1f(u.uGlow, look.glow);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2, count);
    },
    dispose: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}

/** Trạng thái đầu của chùm sợi; trang sở hữu object này và sửa trực tiếp, canvas đọc lại mỗi khung hình. */
export const createThreadView = () => ({
  grow: 1, rows: 0, twist: 1.5, tight: 0, width: 1.05,
  pinch: [0, 0], fan: [0, 0, 0, 0], grid: [0, 1, 0, 0], hub: [0, 0], links: [0, 0, 0, 0, 0],
});

/**
 * Chùm sợi: cam là người tìm việc, xanh là việc làm, bện vào nhau ở chỗ khớp. Vẽ bằng WebGL2, trong suốt nên theo nền sáng/tối.
 * `view`: ref tới createThreadView(). `onFrame(width, height)`: chạy trước mỗi khung hình để trang đặt lại `view`.
 * Không có WebGL2 thì không vẽ gì, nội dung HTML vẫn đủ. Ra khỏi màn hình thì ngừng vẽ.
 */
export default function ThreadCanvas({ view, onFrame, count = 260, className }) {
  const ref = useRef(null);
  const frameHook = useRef(onFrame);
  frameHook.current = onFrame;
  const look = useRef(null);
  look.current = PALETTE[useTheme().resolved];

  useEffect(() => {
    // Canvas tạo trong effect: StrictMode chạy effect hai lần, mà context đã huỷ thì không dùng lại được
    const canvas = document.createElement('canvas');
    canvas.className = 'h-full w-full';
    ref.current.append(canvas);
    const renderer = createRenderer(canvas, count);
    const calm = prefersReducedMotion();
    let frame = 0;
    let visible = false;
    const loop = (now) => {
      frameHook.current?.(canvas.clientWidth, canvas.clientHeight);
      renderer?.draw(view.current, look.current, calm ? 4 : now / 1000);
      frame = visible ? requestAnimationFrame(loop) : 0;
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(loop);
    });
    observer.observe(canvas);
    return () => {
      visible = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer?.dispose();
      canvas.remove();
    };
  }, [view, count]);

  return <div ref={ref} aria-hidden="true" className={className} />;
}
