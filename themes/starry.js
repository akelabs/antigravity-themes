/*
 * Theme #30: Swirling Night (旋涡星夜)
 * Scene algorithm derived from Mix4o445/antigravity-ascii-wallpapers (MIT License, Copyright (c) 2026 Mix4o445).
 */
'use strict';

module.exports = {
  id: 'starry',
  order: 30,
  name: 'Swirling Night',
  nameZh: '旋涡星夜',
  shortName: 'Starry',
  shortNameZh: '星夜',
  light: false,
  description: 'Painterly cobalt night sky with swirling brushwork eddies, cypress, and glowing stars',
  descriptionZh: '钴蓝星河漩涡笔触、燃焰柏树、弯月与灯火村落',
  sky: '#10245e',
  floor: '#0c1838',
  beam: '#24458e',
  chrome: '#0e1e4a',
  panel: '#10204e',
  card: '#1c3266',
  fg: '#f6f4e0',
  muted: '#bccae8',
  border: '#3a5aa0',
  accent: '#ffd84a',
  ink: '#ffd84a',
  glyph: '#24458e',

  createScene(h) {
    const { hash, noise, wrap, grad } = h;
    const STARRY = [
      [0.1, 0.12, 0.05],
      [0.24, 0.4, 0.04],
      [0.42, 0.1, 0.035],
      [-0.3, 0.1, 0.05],
      [-0.16, 0.44, 0.04],
      [0.36, 0.52, 0.03]
    ];
    const SWIRLS = [
      [0.3, 0.3, 0.12],
      [0.56, 0.2, 0.09],
      [0.8, 0.36, 0.11]
    ];

    return {
      pal: [
        '#fff8c0',
        '#ffd84a',
        '#e8a820',
        '#7aa8ec',
        '#4a74c8',
        '#24458e',
        '#0c1a34',
        '#141c28',
        '#ffcf5a'
      ],
      ink: '#081430',
      bg(g, w, hgt) {
        grad(g, w, hgt, [
          [0, '#10245e'],
          [0.6, '#1c3c84'],
          [1, '#0c1838']
        ]);
      },
      f(x, y, t, A, o, i, j) {
        for (let k = 0; k < STARRY.length; k++) {
          const S = STARRY[k];
          const d = Math.hypot(x - (S[0] < 0 ? A + S[0] : S[0]), y - S[1]);
          if (d < S[2] * 0.3) {
            o.t = 1;
            o.c = 0;
            return;
          }
          if (d < S[2]) {
            const ring = Math.sin((d / S[2]) * 14 - t * 1.5 + k);
            if (ring > 0.2) {
              o.v = 0.9;
              o.c = ring > 0.7 ? 1 : 2;
              return;
            }
          }
        }
        {
          const d = Math.hypot(x - (A - 0.12), y - 0.14);
          if (d < 0.06 && Math.hypot(x - (A - 0.1), y - 0.125) > 0.05) {
            o.t = 1;
            o.c = 1;
            return;
          }
        }
        // Flame-shaped cypress on the left
        {
          const q = (0.98 - y) / 0.86;
          const dx = x - A * 0.09;
          const w = q > 0 && q < 1 ? 0.06 * (1 - q) ** 0.6 * (1 + 0.25 * Math.sin(y * 30 + t * 0.8)) : 0;
          if (Math.abs(dx) < w) {
            o.t = 1;
            o.c = Math.sin(y * 50 + dx * 80) > 0.4 ? 7 : 6;
            return;
          }
        }
        // Village roofs with warm lit windows
        if (y > 0.86) {
          const col = Math.floor(x / 0.05);
          const hh = 0.03 + 0.05 * hash(col, 1);
          if (y > 0.95 - hh) {
            o.t = 1;
            o.c = hash(i, j) > 0.86 && y > 0.96 - hh + 0.015 ? 8 : 7;
            return;
          }
        }
        // Brushwork strokes aligned along the swirling flow field
        let ang = (noise(x * 1.3 + t * 0.015, y * 1.6) - 0.5) * 3;
        let band = 0;
        for (let s = 0; s < SWIRLS.length; s++) {
          const sx = SWIRLS[s][0];
          const sy = SWIRLS[s][1];
          const r = SWIRLS[s][2];
          const dx = x - sx * A;
          const dy = y - sy;
          const d = Math.hypot(dx, dy);
          const wgt = Math.exp(-d / (r * 1.6));
          ang = ang * (1 - wgt) + (Math.atan2(dy, dx) + Math.PI / 2) * wgt;
          if (wgt > 0.45) band = Math.sin((d / r) * 9 - Math.atan2(dy, dx) * 0.5 - t * 0.4);
        }
        const a = wrap(ang, Math.PI);
        const n = noise(x * 5, y * 5 + t * 0.05);
        o.g = a < 0.39 || a > 2.75 ? 3 : a < 1.18 ? 18 : a < 1.96 ? 16 : 17;
        o.v = 0.5 + 0.4 * n;
        if (band > 0.35) {
          o.c = 3;
          o.v = 0.95;
          if (band > 0.85) {
            o.t = 1;
            o.c = 4;
          }
        } else {
          o.c = y > 0.78 ? 5 : n > 0.62 ? 3 : n > 0.4 ? 4 : 5;
        }
      }
    };
  }
};
