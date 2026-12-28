import React, { forwardRef, memo, useImperativeHandle, useRef } from 'react';
import { animate, stagger } from 'animejs';
import { APPLICATION_STATUS_LABEL } from '@/components/shared/applicationFlow';
import { SKILLS, dialState } from './dialState';

const CX = 380;
const CY = 340;
const GRID = 13;
const STATUSES = ['PENDING', 'REVIEWED', 'INTERVIEW_SCHEDULED', 'ACCEPTED'];

const point = (radius, degrees) => {
  const rad = ((degrees - 90) * Math.PI) / 180;
  return [CX + radius * Math.cos(rad), CY + radius * Math.sin(rad)];
};
const fix = (n) => Math.round(n * 100) / 100;

const TICKS = Array.from({ length: 100 }, (_, i) => {
  const [x1, y1] = point(186, i * 3.6 + 1.8);
  const [x2, y2] = point(i % 10 === 9 ? 216 : 208, i * 3.6 + 1.8);
  return {
    x1: fix(x1), y1: fix(y1), x2: fix(x2), y2: fix(y2),
    color: `color-mix(in oklab, var(--color-brand-500), var(--color-accent-400) ${i}%)`,
  };
});

const SPAN = 360 / SKILLS.length;
const RINGS = SKILLS.map((skill, i) => {
  const from = i * SPAN + 2.5;
  const to = (i + 1) * SPAN - 2.5;
  const [x1, y1] = point(244, from);
  const [x2, y2] = point(244, to);
  const middle = (from + to) / 2;
  const [lx, ly] = point(270, middle);
  const side = Math.sin((middle * Math.PI) / 180);
  return {
    ...skill,
    d: `M${fix(x1)} ${fix(y1)}A244 244 0 0 1 ${fix(x2)} ${fix(y2)}`,
    lx: fix(lx), ly: fix(ly + 7),
    anchor: Math.abs(side) < 0.2 ? 'middle' : side > 0 ? 'start' : 'end',
    color: `color-mix(in oklab, var(--color-brand-500), var(--color-accent-400) ${i * 25}%)`,
  };
});

// Lưới chấm trong lòng đồng hồ; chấm ngoài vòng tròn vẫn giữ chỗ để sóng lan đúng từ tâm
const DOTS = Array.from({ length: GRID * GRID }, (_, i) => {
  const x = ((i % GRID) - (GRID - 1) / 2) * 26;
  const y = (Math.floor(i / GRID) - (GRID - 1) / 2) * 26;
  return { x: CX + x, y: CY + y, inside: Math.hypot(x, y) < 166 };
});

const CV_LINES = [
  { y: 266, w: 62, x: 382, bold: true }, { y: 282, w: 44, x: 382 },
  { y: 322, w: 58, x: 320, bold: true }, { y: 338, w: 120, x: 320 }, { y: 353, w: 104, x: 320 },
  { y: 383, w: 46, x: 320, bold: true }, { y: 399, w: 112, x: 320 }, { y: 414, w: 78, x: 320 },
];

/** Đồng hồ chấm điểm. Vẽ qua ref (`paint`, `ripple`) để không render lại React ở mỗi khung hình. */
const MatchDial = forwardRef(function MatchDial(_, ref) {
  const svg = useRef(null);
  const parts = useRef(null);

  useImperativeHandle(ref, () => {
    const get = () => {
      if (!parts.current) {
        const all = (name) => [...svg.current.querySelectorAll(`[data-part="${name}"]`)];
        parts.current = {
          ticks: all('tick'), rings: all('ring'), labels: all('label'), cvLines: all('cv-line'), statuses: all('status'), dots: all('dot'),
          needle: all('needle')[0], number: all('number')[0], score: all('score')[0], job: all('job')[0],
          skills: all('skills')[0], cv: all('cv')[0], status: all('status-list')[0], statusLine: all('status-line')[0],
        };
      }
      return parts.current;
    };
    return {
      paint(p, example) {
        const el = get();
        const s = dialState(p, example.score);
        const score = Math.round(s.score);
        el.ticks.forEach((tick, i) => { tick.style.opacity = i < score ? 1 : 0; });
        el.needle.setAttribute('transform', `rotate(${fix(s.score * 3.6)} ${CX} ${CY})`);
        el.score.textContent = score;
        el.job.textContent = p < 1 ? example.title : 'Java Backend Developer';
        el.number.style.opacity = s.number;
        el.rings.forEach((ring, i) => {
          // Độ dài 0 vẫn vẽ ra một chấm ở vài trình duyệt nên ẩn hẳn
          ring.style.strokeDasharray = `${s.rings[i]} 1`;
          ring.style.opacity = s.rings[i] > 0.005 ? 1 : 0;
        });
        el.skills.style.opacity = s.skillLabels;
        el.labels.forEach((label, i) => { label.style.opacity = SKILLS[i].known ? 1 : 0.55 + 0.45 * s.rings[i]; });
        el.cv.style.opacity = Math.min(1, s.cv * 1.6);
        el.cv.setAttribute('transform', `translate(0 ${fix((1 - s.cv) * 26)})`);
        el.cvLines.forEach((line, i) => {
          const grown = Math.min(1, Math.max(0, s.cv * (CV_LINES.length + 2) - i) / 3);
          line.setAttribute('width', fix(CV_LINES[i].w * grown));
        });
        el.status.style.opacity = s.status;
        el.statusLine.setAttribute('height', fix(Math.min(3, Math.max(0, s.statusReached - 1)) * 52));
        el.statuses.forEach((row, i) => { row.style.opacity = s.statusReached > i + 0.35 ? 1 : 0.35; });
      },
      ripple() {
        animate(get().dots, {
          r: [{ to: 3.6, duration: 220, ease: 'out(2)' }, { to: 1.5, duration: 700, ease: 'inOut(2)' }],
          opacity: [{ to: 0.85, duration: 220 }, { to: 0.22, duration: 700 }],
          delay: stagger(55, { grid: [GRID, GRID], from: 'center' }),
        });
      },
    };
  }, []);

  return (
    <svg ref={svg} viewBox="0 0 760 680" className="block h-full w-full overflow-visible" aria-hidden="true" focusable="false">
      <g>
        {DOTS.map((d, i) => (
          <circle key={i} data-part="dot" cx={d.x} cy={d.y} r="1.5" opacity="0.22" fill="var(--color-brand-300)" display={d.inside ? undefined : 'none'} />
        ))}
      </g>

      <g strokeWidth="3" strokeLinecap="round">
        {TICKS.map((t, i) => <line key={i} data-base-tick="" x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="var(--color-slate-700)" />)}
        {TICKS.map((t, i) => (
          <line key={i} data-part="tick" x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} style={{ stroke: t.color, opacity: 0, transition: 'opacity 160ms linear' }} />
        ))}
      </g>
      <g data-part="needle">
        <circle cx={CX} cy={CY - 172} r="5" fill="white" />
      </g>

      <g fill="none" strokeWidth="7">
        {RINGS.map((r) => <path key={r.name} d={r.d} stroke="var(--color-slate-800)" />)}
        {RINGS.map((r) => <path key={r.name} data-part="ring" d={r.d} pathLength="1" style={{ stroke: r.color, strokeDasharray: '0 1', opacity: 0 }} />)}
      </g>
      <g data-part="skills" fontSize="21" fontWeight="600" fill="white" style={{ opacity: 0 }}>
        {RINGS.map((r) => <text key={r.name} data-part="label" x={r.lx} y={r.ly} textAnchor={r.anchor}>{r.name}</text>)}
      </g>

      <g data-part="number" textAnchor="middle" fill="white" className="font-display">
        <text data-part="score" x={CX} y={CY + 26} fontSize="124" fontWeight="700" className="tabular-nums" letterSpacing="-4">0</text>
        <text data-part="job" x={CX} y={CY + 72} fontSize="19" fontWeight="500" fill="var(--color-slate-300)">Java Backend Developer</text>
      </g>

      <g data-part="cv" style={{ opacity: 0 }}>
        <rect x="298" y="226" width="164" height="224" rx="10" fill="white" />
        <circle cx="342" cy="272" r="22" fill="var(--color-brand-200)" />
        <circle cx="342" cy="266" r="8" fill="var(--color-brand-600)" />
        <path d="M327 285a15 13 0 0 1 30 0" fill="var(--color-brand-600)" />
        {CV_LINES.map((l, i) => (
          <rect key={i} data-part="cv-line" x={l.x} y={l.y} width="0" height="6" rx="3" fill={l.bold ? 'var(--color-brand-600)' : 'var(--color-slate-300)'} />
        ))}
      </g>

      <g data-part="status-list" fontSize="23" fontWeight="600" fill="white" style={{ opacity: 0 }}>
        <rect x="302" y="262" width="4" height="156" fill="var(--color-slate-700)" />
        <rect data-part="status-line" x="302" y="262" width="4" height="0" fill="var(--color-accent-400)" />
        {STATUSES.map((status, i) => (
          <g key={status} data-part="status" style={{ opacity: 0.35, transition: 'opacity 200ms linear' }}>
            <circle cx="304" cy={262 + i * 52} r="11" fill="var(--color-accent-500)" />
            <path d={`M299 ${262 + i * 52}l4 4 7-8`} fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <text x="328" y={270 + i * 52}>{APPLICATION_STATUS_LABEL[status]}</text>
          </g>
        ))}
      </g>
    </svg>
  );
});

export default memo(MatchDial);
