/**
 * Logo của các công ty demo, vẽ bằng hình học rồi mã hoá PNG ngay trong Node (không cần thư viện hay file ảnh trong repo).
 * Toạ độ từ -1 đến 1, gốc ở giữa, y hướng xuống. Mỗi logo: màu nền và các lớp [màu, hàm (x, y) → có tô không].
 */
import { deflateSync, crc32 as zlibCrc32 } from 'node:zlib';

const SIZE = 256;
const SAMPLES = 3; // mỗi điểm ảnh lấy 3×3 mẫu cho mép mịn

const circle = (cx, cy, r) => (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const ring = (cx, cy, r, w) => (x, y) => Math.abs(Math.hypot(x - cx, y - cy) - r) <= w / 2;
const rect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const any = (...shapes) => (x, y) => shapes.some((s) => s(x, y));
const both = (a, b) => (x, y) => a(x, y) && b(x, y);
const minus = (a, b) => (x, y) => a(x, y) && !b(x, y);
const line = (ax, ay, bx, by, w) => (x, y) => {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy) <= w / 2;
};
const path = (w, ...points) => any(...points.slice(1).map((p, i) => line(...points[i], ...p, w)));
const poly = (...points) => (x, y) => {
  let inside = false;
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  });
  return inside;
};
const star = (cx, cy, outer, inner, tips) => poly(...Array.from({ length: tips * 2 }, (_, i) => {
  const [a, r] = [(i * Math.PI) / tips - Math.PI / 2, i % 2 ? inner : outer];
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}));
/** Cánh hoa hình lá đi từ (cx, cy) theo góc `deg` (0 = thẳng lên). */
const petal = (cx, cy, length, width, deg) => {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return (x, y) => {
    const [u, v] = [(x - cx) * c + (y - cy) * s, -(x - cx) * s + (y - cy) * c];
    const t = -v / length;
    return t >= 0 && t <= 1 && Math.abs(u) <= (width / 2) * Math.sin(Math.PI * t);
  };
};
const wave = (y0, w) => (x, y) => Math.abs(y - y0 - 0.07 * Math.sin(x * 7)) <= w / 2 && Math.abs(x) <= 0.68;

const WHITE = '#FFFFFF';
const LOGOS = {
  finnova: ['#1D4ED8', [WHITE, any(rect(-0.6, 0.15, -0.32, 0.6), rect(-0.14, -0.15, 0.14, 0.6), rect(0.32, -0.02, 0.6, 0.6))], ['#FBBF24', star(0.46, -0.42, 0.3, 0.09, 4)]],
  dataviet: ['#0F766E', [WHITE, ring(0, 0, 0.56, 0.17)], ['#0F766E', poly([0, 0], [1, -0.55], [1, 0.25])], ['#5EEAD4', circle(0, 0, 0.24)]],
  saomai: ['#172554', ['#FACC15', star(0, 0.03, 0.68, 0.28, 5)]],
  cloudpeak: ['#0284C7', [WHITE, any(circle(-0.34, 0.12, 0.3), circle(0.36, 0.14, 0.28), circle(0, -0.14, 0.4), rect(-0.34, 0.05, 0.36, 0.42))], ['#0284C7', poly([-0.36, 0.43], [0, -0.16], [0.36, 0.43])]],
  medlink: ['#BE123C', [WHITE, any(ring(-0.24, 0, 0.36, 0.15), ring(0.24, 0, 0.36, 0.15))], ['#FDA4AF', any(rect(-0.05, -0.16, 0.05, 0.16), rect(-0.16, -0.05, 0.16, 0.05))]],
  greenroute: ['#15803D', [WHITE, path(0.16, [-0.45, 0.5], [-0.45, 0.02], [0.45, 0.02], [0.45, -0.42])], ['#BEF264', any(circle(-0.45, 0.5, 0.18), circle(0.45, -0.46, 0.18))]],
  sunbay: ['#0E7490', ['#FDBA74', both(circle(0, 0.05, 0.46), rect(-1, -1, 1, 0.05))], [WHITE, any(wave(0.24, 0.1), wave(0.48, 0.1))]],
  ancu: ['#9A3412', [WHITE, any(poly([-0.68, -0.05], [0, -0.62], [0.68, -0.05]), rect(-0.48, 0.05, 0.48, 0.58))], ['#9A3412', rect(-0.13, 0.22, 0.13, 0.58)]],
  brightpath: ['#4338CA', [WHITE, any(poly([-0.62, 0.02], [-0.05, 0.18], [-0.05, 0.6], [-0.62, 0.44]), poly([0.62, 0.02], [0.05, 0.18], [0.05, 0.6], [0.62, 0.44]))], ['#FDE047', circle(0, -0.28, 0.25)]],
  pharmaplus: ['#047857', [WHITE, any(rect(-0.2, -0.6, 0.2, 0.6), rect(-0.6, -0.2, 0.6, 0.2))], ['#6EE7B7', circle(0, 0, 0.17)]],
  solarviet: ['#F59E0B', [WHITE, any(circle(0, 0, 0.3), ...Array.from({ length: 8 }, (_, i) => line(0.46 * Math.cos((i * Math.PI) / 4), 0.46 * Math.sin((i * Math.PI) / 4), 0.64 * Math.cos((i * Math.PI) / 4), 0.64 * Math.sin((i * Math.PI) / 4), 0.13)))]],
  vinamech: ['#334155', ['#E2E8F0', any(circle(0, 0, 0.46), ...Array.from({ length: 8 }, (_, i) => line(0, 0, 0.58 * Math.cos((i * Math.PI) / 4), 0.58 * Math.sin((i * Math.PI) / 4), 0.2)))], ['#334155', circle(0, 0, 0.2)]],
  peoplefirst: ['#7E22CE', ['#D8B4FE', any(circle(-0.38, -0.2, 0.17), circle(0.38, -0.2, 0.17), both(circle(-0.38, 0.42, 0.34), rect(-1, -1, 1, 0.42)), both(circle(0.38, 0.42, 0.34), rect(-1, -1, 1, 0.42)))], [WHITE, any(circle(0, -0.3, 0.23), both(circle(0, 0.5, 0.45), rect(-1, -1, 1, 0.5)))]],
  pixelnest: ['#DB2777', [WHITE, any(...[[0, 0], [0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1]].map(([r, c]) => rect(-0.58 + c * 0.41, -0.58 + r * 0.41, -0.24 + c * 0.41, -0.24 + r * 0.41)))], ['#FBCFE8', rect(0.24, 0.24, 0.58, 0.58)]],
  adverge: ['#DC2626', [WHITE, any(poly([-0.6, -0.16], [-0.2, -0.16], [0.28, -0.52], [0.28, 0.52], [-0.2, 0.16], [-0.6, 0.16]), rect(-0.44, 0.1, -0.22, 0.52))], ['#FECACA', both(any(ring(0.2, 0, 0.36, 0.1)), rect(0.4, -0.3, 1, 0.3))]],
  lotusbank: ['#9D174D', ['#F9A8D4', any(petal(0, 0.42, 0.82, 0.42, 58), petal(0, 0.42, 0.82, 0.42, -58))], ['#FBCFE8', any(petal(0, 0.42, 0.88, 0.42, 30), petal(0, 0.42, 0.88, 0.42, -30))], [WHITE, petal(0, 0.42, 0.98, 0.44, 0)]],
  taxwise: ['#1E3A5F', [WHITE, minus(rect(-0.46, -0.6, 0.46, 0.6), any(rect(-0.28, -0.42, 0.28, -0.32), rect(-0.28, -0.2, 0.1, -0.1)))], ['#10B981', path(0.14, [-0.24, 0.24], [-0.05, 0.42], [0.28, 0.06])]],
  shopease: ['#EA580C', [WHITE, any(poly([-0.5, -0.18], [0.5, -0.18], [0.6, 0.6], [-0.6, 0.6]), both(ring(0, -0.2, 0.28, 0.12), rect(-1, -1, 1, -0.18)))], ['#EA580C', both(ring(0, 0.08, 0.24, 0.1), rect(-1, 0.08, 1, 1))]],
  nexacode: ['#312E81', [WHITE, any(path(0.15, [-0.3, -0.36], [-0.62, 0], [-0.3, 0.36]), path(0.15, [0.3, -0.36], [0.62, 0], [0.3, 0.36]))], ['#A5B4FC', line(0.12, -0.44, -0.12, 0.44, 0.15)]],
  insightlab: ['#111827', ['#C4B5FD', minus(both(circle(0, 0.52, 0.86), circle(0, -0.52, 0.86)), circle(0, 0, 0.27))], [WHITE, circle(0, 0, 0.15)]],
};

export const LOGO_KEYS = Object.keys(LOGOS);

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// zlib.crc32 chỉ có từ Node 20.15; script hỗ trợ Node 18
const crc32 = zlibCrc32 || ((buf) => {
  let crc = ~0;
  for (const byte of buf) {
    crc ^= byte;
    for (let k = 0; k < 8; k += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
});

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const [length, crc] = [Buffer.alloc(4), Buffer.alloc(4)];
  length.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** Ảnh PNG 256×256 của logo. */
export function renderLogo(key) {
  const [background, ...layers] = LOGOS[key];
  const base = rgb(background);
  const painted = layers.map(([color, shape]) => [rgb(color), shape]);
  const rows = Buffer.alloc(SIZE * (SIZE * 3 + 1)); // byte đầu mỗi dòng = 0 (không lọc)
  for (let py = 0; py < SIZE; py += 1) {
    for (let px = 0; px < SIZE; px += 1) {
      const sum = [0, 0, 0];
      for (let s = 0; s < SAMPLES * SAMPLES; s += 1) {
        const x = ((px + ((s % SAMPLES) + 0.5) / SAMPLES) / SIZE) * 2 - 1;
        const y = ((py + (Math.floor(s / SAMPLES) + 0.5) / SAMPLES) / SIZE) * 2 - 1;
        let color = base;
        for (const [fill, shape] of painted) if (shape(x, y)) color = fill;
        color.forEach((v, i) => { sum[i] += v; });
      }
      sum.forEach((v, i) => { rows[py * (SIZE * 3 + 1) + 1 + px * 3 + i] = Math.round(v / (SAMPLES * SAMPLES)); });
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(SIZE, 0);
  header.writeUInt32BE(SIZE, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8 bit, RGB
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}
