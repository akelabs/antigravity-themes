/*
 * Theme #32: Ice Giant (冰巨星环)
 * Scene algorithm derived from Mix4o445/antigravity-ascii-wallpapers (MIT License, Copyright (c) 2026 Mix4o445).
 */
'use strict';

module.exports = {
  id: 'saturn',
  order: 32,
  name: 'Ice Giant',
  nameZh: '冰巨星环',
  shortName: 'Saturn',
  shortNameZh: '星环',
  light: false,
  description: 'Cyan ice giant with tilted crystalline rings, polar aurora, and orbiting moons',
  descriptionZh: '深空冰蓝行星、倾斜冰晶星环、极光与绕行卫星',
  sky: '#020a12',
  floor: '#05182a',
  beam: '#145a7a',
  chrome: '#030c16',
  panel: '#04101c',
  card: '#0e2030',
  fg: '#effdff',
  muted: '#a8d4e2',
  border: '#1e4a62',
  accent: '#6cd0e6',
  ink: '#b4f0fa',
  glyph: '#0e2a3e',

  createScene(h) {
    const { noise, wrap, grad, glow, stars } = h;
    const SATURN_MOONS = [
      [0.48, 0.06, 0, 0.016],
      [0.6, 0.04, 2, 0.012],
      [0.72, 0.025, 4, 0.02]
    ];

    return {
      pal: [
        '#effdff',
        '#b4f0fa',
        '#6cd0e6',
        '#2e92b4',
        '#145a7a',
        '#d4ecff',
        '#7a9cbc',
        '#dce8ff',
        '#9ae8c8'
      ],
      ink: '#020a12',
      bg(g, w, hgt) {
        grad(g, w, hgt, [
          [0, '#020a12'],
          [1, '#05182a']
        ]);
        glow(g, w - hgt * 0.4, hgt * 0.5, hgt * 0.5, '#4ad0e81c');
      },
      f(x, y, t, A, o, i, j) {
        const cx = A - 0.4;
        const cy = 0.5;
        const r = 0.2;
        const dx = x - cx;
        const dy = y - cy;
        const d = Math.hypot(dx, dy);
        const ry = (dy + dx * 0.5) * 2.2;
        const rr = Math.hypot(dx, ry);
        const rw = Math.max(0.006, o.ch * 0.45);
        const ring =
          Math.abs(rr - 0.3) < rw ||
          Math.abs(rr - 0.34) < rw * 0.7 ||
          Math.abs(rr - 0.37) < rw * 0.5;
        if (ring && (ry > 0 || d > r)) {
          o.v = 0.7;
          o.c = rr < 0.32 ? 5 : 6;
          o.g = 3;
          return;
        }
        if (d < r) {
          const z = Math.sqrt(1 - (d / r) ** 2);
          const lit = (-dx * 0.7 - dy * 0.35) / r + z * 0.55;
          const sx = wrap(t * 0.02, 1) * 2 - 1;
          if (dy < -r * 0.82 && Math.sin(t * 2 + dx * 40) > -0.2) {
            o.t = 1;
            o.c = 8;
            return;
          }
          const spot =
            Math.abs(sx) < 0.9 &&
            ((dx / r - sx) / 0.16) ** 2 + ((dy / r - 0.2) / 0.07) ** 2 < 1;
          o.t = 1;
          o.c = spot
            ? 4
            : lit > 0.95
              ? 0
              : lit > 0.6
                ? 1
                : lit > 0.25
                  ? 2
                  : lit > -0.1
                    ? 3
                    : 4;
          if (!spot && o.c < 3 && Math.sin((dy / r) * 18 + noise(x * 6, y * 30) * 2) > 0.85) {
            o.c++;
          }
          return;
        }
        for (let m = 0; m < SATURN_MOONS.length; m++) {
          const M = SATURN_MOONS[m];
          const a = t * M[1] + M[2];
          const mx = cx + M[0] * Math.cos(a);
          const my = cy - M[0] * 0.2 * Math.cos(a) + M[0] * 0.25 * Math.sin(a);
          if (Math.sin(a) < 0 && Math.hypot(mx - cx, my - cy) < r) continue;
          if (Math.hypot(x - mx, y - my) < M[3]) {
            o.t = 1;
            o.c = x < mx ? 1 : 3;
            return;
          }
        }
        stars(o, i, j, t, 7, y, 1.1);
      }
    };
  }
};
