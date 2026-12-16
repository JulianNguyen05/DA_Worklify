// Sinh src/styles/theme-dark.css (biến màu cho giao diện tối) từ bảng màu mặc định của Tailwind 4 + màu brand.
// Chạy trong frontend-app/: node scripts/gen-dark-theme.mjs node_modules/tailwindcss/theme.css src/index.css src/styles/theme-dark.css
import fs from 'node:fs';
const [, , themeCss, indexCss, outFile] = process.argv;
const src = fs.readFileSync(themeCss, 'utf8') + '\n' + fs.readFileSync(indexCss, 'utf8');
const pal = {};
for (const m of src.matchAll(/--color-([a-z]+)-(\d+):\s*([^;]+);/g)) {
  (pal[m[1]] ??= {})[m[2]] = m[3].trim();
}
const SH = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];
const NEUTRAL = ['slate', 'gray', 'zinc', 'neutral', 'stone'];
const COLORED = ['brand', 'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky',
  'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose'];
const SURFACE = '#121a2a';
const NEUTRAL_DARK = {
  50: '#0b111d', 100: '#1a2333', 200: '#273246', 300: '#364359', 400: '#5f6e85', 500: '#8592a8',
  600: '#a3afc2', 700: '#c3ccda', 800: '#dbe2ec', 900: '#eef2f7', 950: '#f8fafc',
};
const dark = [], light = [];
for (const f of NEUTRAL) for (const s of SH) {
  if (!pal[f]?.[s]) continue;
  dark.push(`  --color-${f}-${s}: ${NEUTRAL_DARK[s]};`);
  light.push(`  --color-${f}-${s}: ${pal[f][s]};`);
}
for (const f of COLORED) {
  const o = pal[f];
  if (!o) { console.error('missing', f); continue; }
  const mix = (c, p) => `color-mix(in oklab, ${c} ${p}%, ${SURFACE})`;
  const map = {
    50: mix(o[500], 12), 100: mix(o[500], 20), 200: mix(o[500], 32), 300: mix(o[400], 55),
    700: o[500], 800: o[400], 900: o[300], 950: o[200],
  };
  for (const s of SH) {
    if (!map[s]) continue;
    dark.push(`  --color-${f}-${s}: ${map[s]};`);
    light.push(`  --color-${f}-${s}: ${o[s]};`);
  }
}
// Màu "Blueprint Dossier" (ink/paper/graphite): template CV dùng (được trả lại trong .theme-light),
// trang Hồ sơ ứng viên cũng dùng nên vẫn phải đổi ở giao diện tối.
const single = {};
for (const m of src.matchAll(/--color-(ink|ink-dark|ink-light|paper|graphite):\s*([^;]+);/g)) single[m[1]] = m[2].trim();
const SINGLE_DARK = {
  'ink-dark': '#93c5fd', 'ink-light': `color-mix(in oklab, #2563eb 18%, ${SURFACE})`,
  paper: '#0b111d', graphite: '#e2e8f0',
};
for (const [k, v] of Object.entries(SINGLE_DARK)) {
  if (!single[k]) { console.error('missing', k); continue; }
  dark.push(`  --color-${k}: ${v};`);
  light.push(`  --color-${k}: ${single[k]};`);
}
const out = `/* =========================================================
   GIAO DIỆN TỐI — FILE SINH TỰ ĐỘNG từ bảng màu Tailwind 4 (+ brand trong index.css).
   Cách làm: khi <html class="dark">, đổi giá trị các biến màu --color-* thay vì rải dark: khắp nơi:
   - slate/gray/... đảo thang (50 thành nền tối nhất, 900 thành chữ sáng nhất);
   - màu có sắc: 50–300 thành nền tối pha sắc, 700–950 sáng lên để đọc được trên nền tối;
     400–600 giữ nguyên (nút bg-brand-600 + chữ trắng vẫn đúng).
   - .theme-light / .cv-paper-root trả lại toàn bộ giá trị gốc: trang giấy CV, ảnh xem trước,
     CvPrintPage luôn nền trắng chữ đen.
   Muốn chỉnh: sửa NEUTRAL_DARK / map trong scripts/gen-dark-theme.mjs rồi chạy lại, hoặc sửa tay cẩn thận cả hai khối.
   ========================================================= */
.dark {
${dark.join('\n')}
}

.dark .theme-light,
.dark .cv-paper-root {
${light.join('\n')}
}
`;
fs.writeFileSync(outFile, out);
console.log('dark vars', dark.length, 'light vars', light.length);
