import React, { useEffect, useRef } from 'react';
import { animate } from 'animejs';
import MatchDial from '@/pages/public/HomePage/MatchDial';
import { EXAMPLES } from '@/pages/public/HomePage/dialState';
import { prefersReducedMotion } from '@/utils/motion';

/** Đồng hồ chấm điểm của trang chủ, lần lượt chấm vài công việc ví dụ. Tải riêng vì kéo theo anime.js. */
export default function DialLoop() {
  const dial = useRef(null);
  useEffect(() => {
    const demo = { index: 0, score: 0 };
    const paint = () => dial.current?.paint(0, { title: EXAMPLES[demo.index].title, score: demo.score });
    if (prefersReducedMotion()) {
      demo.score = EXAMPLES[0].score;
      paint();
      return undefined;
    }
    let current;
    let timer;
    const play = () => {
      dial.current?.ripple();
      current = animate(demo, {
        score: EXAMPLES[demo.index].score, duration: 1500, ease: 'inOut(3)', onUpdate: paint,
        onComplete: () => {
          timer = setTimeout(() => {
            // Về 0 rồi mới đổi tên việc để điểm không đi nhầm với việc khác
            current = animate(demo, {
              score: 0, duration: 500, ease: 'in(2)', onUpdate: paint,
              onComplete: () => { demo.index = (demo.index + 1) % EXAMPLES.length; play(); },
            });
          }, 2600);
        },
      });
    };
    paint();
    timer = setTimeout(play, 300);
    return () => { clearTimeout(timer); current?.cancel(); };
  }, []);
  return <MatchDial ref={dial} />;
}
