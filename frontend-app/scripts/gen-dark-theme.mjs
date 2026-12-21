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
// Phải khớp --color-surface của html.dark trong src/index.css.
const SURFACE = '#1b2537';
// Thang trung tính tối (đảo ngược). Mục tiêu, đo bằng tỉ lệ tương phản WCAG:
// - nền trang (50) xanh than chứ không đen kịt; thẻ (surface) và 100 tách khỏi nền ~1.15:1;
//   viền 200/300 thấy được trên thẻ;
// - chữ phụ 400 ≥ 4.5:1 trên nền trang, trên thẻ và trên 100; 500–900 sáng dần.
const NEUTRAL_DARK = {
  50: '#111827', 100: '#252f43', 200: '#344158', 300: '#4b5973', 400: '#8e9bb1', 500: '#a4afc1',
  600: '#bcc5d4', 700: '#d3dae5', 800: '#e3e8f0', 900: '#f1f5f9', 950: '#f8fafc',
};
const dark = [], light = [], textFix = [], hoverFix = [];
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
    // 800–950 (chữ đậm trên nền nhạt: badge, đếm số) sáng hơn một bậc để ≥ 4.5:1 trên nền pha sắc 100/200.
    700: o[500], 800: o[300], 900: o[200], 950: o[100],
  };
  // Chữ text-*-500/600/700 vốn để đọc trên nền trắng, trên nền tối chỉ đạt ~3–4:1. Biến 500/600
  // phải giữ nguyên (nút bg-*-600 chữ trắng), nên chỉ đổi màu CHỮ của các lớp này sang tông 400.
  for (const s of ['500', '600', '700']) textFix.push([`text-${f}-${s}`, f]);
  // hover:/group-hover: text-*-500..700 (link, tiêu đề thẻ khi rê chuột): trên nền tối sẽ tối đi thay vì
  // sáng lên, nên đổi sang tông 300 gốc (giá trị thật, vì biến 300 ở chế độ tối là nền pha sắc).
  for (const s of ['500', '600', '700']) hoverFix.push([s, f, o[300]]);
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
  paper: NEUTRAL_DARK[50], graphite: '#e2e8f0',
};
for (const [k, v] of Object.entries(SINGLE_DARK)) {
  if (!single[k]) { console.error('missing', k); continue; }
  dark.push(`  --color-${k}: ${v};`);
  light.push(`  --color-${k}: ${single[k]};`);
}
// Bỏ qua vùng giữ bảng màu sáng và phần tử đã tự đặt dark:text-*. Bọc trong :where() để độ ưu tiên
// bằng đúng lớp gốc (0,1,0): hover:text-* / focus:text-* vẫn thắng; nằm sau trong layer utilities
// nên thắng lớp gốc.
const TEXT_SKIP = ':where(.theme-light, .theme-light *, .cv-paper-root, .cv-paper-root *, [class*="dark:text-"])';
const textRules = textFix
  .map(([cls, f]) => `  :where(.dark) .${cls}:not(${TEXT_SKIP}) { color: var(--color-${f}-400); }`)
  .concat(
    // text-ink (#2563eb, chữ nhấn ở trang hồ sơ) cũng chỉ ~3:1 trên nền tối; biến ink giữ nguyên vì bg-ink có chữ trắng.
    `  :where(.dark) .text-ink:not(${TEXT_SKIP}) { color: var(--color-brand-400); }`,
  )
  .join('\n');
// Cùng độ ưu tiên với lớp hover:/group-hover: của Tailwind (0,2,0) và nằm sau nên thắng.
const hoverRules = hoverFix
  .flatMap(([s, f, c]) => [
    `  :where(.dark) .hover\\:text-${f}-${s}:hover:not(${TEXT_SKIP}) { color: ${c}; }`,
    `  :where(.dark) .group-hover\\:text-${f}-${s}:is(:where(.group):hover *):not(${TEXT_SKIP}) { color: ${c}; }`,
  ])
  .join('\n');
const out = `/* =========================================================
   GIAO DIỆN TỐI — FILE SINH TỰ ĐỘNG từ bảng màu Tailwind 4 (+ brand trong index.css).
   Cách làm: khi <html class="dark">, đổi giá trị các biến màu --color-* thay vì rải dark: khắp nơi:
   - slate/gray/... đảo thang (50 thành nền tối nhất, 900 thành chữ sáng nhất);
   - màu có sắc: 50–300 thành nền tối pha sắc, 700–950 sáng lên để đọc được trên nền tối;
     400–600 giữ nguyên (nút bg-brand-600 + chữ trắng vẫn đúng);
     riêng lớp chữ text-*-500/600/700 đổi sang tông 400 (khối @layer utilities cuối file).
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

@layer utilities {
${textRules}
${hoverRules}
}
`;
fs.writeFileSync(outFile, out);
console.log('dark vars', dark.length, 'light vars', light.length, 'text fixes', textFix.length);
