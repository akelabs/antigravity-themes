/*
 * Theme #04: Koi Pond (锦鲤池塘)
 * Scene algorithm derived from Mix4o445/antigravity-ascii-wallpapers (MIT License, Copyright (c) 2026 Mix4o445).
 */
'use strict';

module.exports = {
  id: 'koi',
  order: 4,
  name: 'Koi Pond',
  nameZh: '锦鲤池塘',
  shortName: 'Koi',
  shortNameZh: '锦鲤',
  light: false,
  description: 'Tranquil emerald pond with drifting koi, lotus pads, and raindrop ripples',
  descriptionZh: '碧绿池塘中悠然游弋的锦鲤、浮萍荷花与涟漪水波',
  sky: '#315c4f',
  floor: '#1c493e',
  beam: '#8ce2bd',
  chrome: '#2d584b',
  panel: '#193d34',
  card: '#315b4e',
  fg: '#f0f7e9',
  muted: '#c2d8c3',
  border: '#638c71',
  accent: '#dfc890',
  ink: '#ead0a1',
  glyph: '#475e39',

  createScene(h) {
    const { hash, noise, wrap, grad, glow } = h;

    const KOI = [
      [0.83, 0.3, 0.1, 0.09, 0.11, 0, 0.3, 0],
      [0.86, 0.72, 0.08, 0.07, -0.09, 2, 0.24, 1],
      [0.13, 0.5, 0.06, 0.16, 0.08, 4, 0.27, 2]
    ];
    const KOIP = [
      [1, 3],
      [2, 1],
      [4, 2]
    ];
    const LILY = [
      [0.05, 0.16, 0.1, 1, 0],
      [0.95, 0.1, 0.085, 4, 1],
      [0.93, 0.9, 0.11, 2, 0],
      [0.08, 0.87, 0.09, 5, 1],
      [0.035, 0.52, 0.06, 0.5, 0],
      [0.97, 0.52, 0.055, 3, 0]
    ];

    return {
      pal: [
        '#8fe3c0',
        '#f6f3e8',
        '#ef7d3a',
        '#cf3d2e',
        '#1b2621',
        '#78b858',
        '#4a8a3c',
        '#f7b9cd',
        '#5aa489'
      ],
      ink: '#2a3b2f',
      bg(g, w, hgt) {
        grad(g, w, hgt, [
          [0, '#3c6f5f'],
          [0.5, '#27594b'],
          [1, '#183f35']
        ]);
        glow(g, w * 0.5, hgt * 0.5, hgt * 0.9, '#000c0820');
      },
      f(x, y, t, A, o, i, j) {
        for (let k = 0; k < 3; k++) {
          const F = KOI[k];
          const a = t * F[4] + F[5];
          const cx = A * F[0] + F[2] * Math.cos(a);
          const cy = F[1] + F[3] * Math.sin(a);
          const dx = x - cx;
          const dy = y - cy;
          const L = F[6];
          if (dx * dx + dy * dy > L * L * 0.36) continue;
          const ang = Math.atan2(F[3] * Math.cos(a) * F[4], -F[2] * Math.sin(a) * F[4]);
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const u = (dx * ca + dy * sa) / (L * 0.5);
          let v = (-dx * sa + dy * ca) / (L * 0.5);
          v -=
            Math.sin(u * 2.4 + t * (4.2 + 2.5 * (o.e || 0)) + k) *
            (0.065 + 0.025 * (o.e || 0)) *
            (1 - u);
          if (u > -0.72 && u < 1) {
            const q = (u - 0.18) / 0.86;
            const w = 0.32 * Math.pow(Math.max(0, 1 - q * q), 0.6);
            if (Math.abs(v) < w) {
              o.t = 1;
              o.c = KOIP[F[7]][noise(u * 2.6 + k * 9, v * 5 + k * 3) > 0.56 ? 1 : 0];
              return;
            }
            if (u > 0.2 && u < 0.5 && Math.abs(v) < w + 0.12) {
              o.v = 0.6;
              o.c = KOIP[F[7]][0];
              return;
            }
          }
          if (u <= -0.6 && u > -1.2 && Math.abs(v) < 0.04 + (-0.6 - u) * 0.6) {
            o.v = 0.8;
            o.c = KOIP[F[7]][0];
            return;
          }
          if (Math.abs(v) < 0.5 && u < 1.1) {
            o.v = 0.12;
            o.c = 8;
          }
        }
        for (let k = 0; k < LILY.length; k++) {
          const P = LILY[k];
          const dx = x - A * P[0];
          const dy = y - P[1] - 0.004 * Math.sin(t * 0.5 + k);
          const r = P[2];
          const d = Math.hypot(dx, dy);
          if (d > r) continue;
          const aa = wrap(Math.atan2(dy, dx) - P[3], Math.PI * 2);
          if (aa < 0.5 && d > r * 0.15) continue;
          if (P[4] && d < r * 0.34) {
            o.t = 1;
            o.c = 7;
            return;
          }
          o.t = 1;
          o.c = d > r * 0.82 || Math.abs(Math.sin(aa * 4)) < 0.08 ? 6 : 5;
          return;
        }
        for (let k = 0; k < 4; k++) {
          const cyc = t * 0.16 + k * 0.27;
          const p = wrap(cyc, 1);
          const n = Math.floor(cyc);
          const d = Math.hypot(x - A * hash(k, n + 11), (y - 0.15 - 0.7 * hash(k, n + 12)) * 1.8);
          if (Math.abs(d - p * 0.2) < 0.008) {
            o.v = (1 - p) * 0.9;
            o.c = 0;
            return;
          }
        }
        const wn = noise(x * 2.6 + t * 0.04, y * 5.5 - t * 0.02) * 7;
        const wl = Math.abs(wn - Math.round(wn));
        if (wl < 0.04 && hash(i, j >> 1) > 0.5) {
          o.g = 14;
          o.c = 8;
          o.v = 0.45;
        }
      }
    };
  }
};
