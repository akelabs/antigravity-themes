/*
 * Theme #05: Jellyfish (深海水母)
 * Scene algorithm derived from Mix4o445/antigravity-ascii-wallpapers (MIT License, Copyright (c) 2026 Mix4o445).
 */
'use strict';

module.exports = {
  id: 'jelly',
  order: 5,
  name: 'Jellyfish',
  nameZh: '深海水母',
  shortName: 'Jelly',
  shortNameZh: '水母',
  light: false,
  description: 'Bioluminescent abyssal jellyfish pulsing gently through deep ocean currents',
  descriptionZh: '深海微光中缓缓脉动漂浮的荧光水母与浮游微粒',
  sky: '#0c2e3e',
  floor: '#07111f',
  beam: '#286db0',
  chrome: '#0b2c3e',
  panel: '#0b1520',
  card: '#172b39',
  fg: '#edf1f7',
  muted: '#b6c6d6',
  border: '#42566e',
  accent: '#e8a7d0',
  ink: '#bca5d2',
  glyph: '#2d3148',

  createScene(h) {
    const { hash, wrap, grad, glow } = h;
    const JELLY = [
      [0.12, 0.25, 0.3, 0],
      [0.87, 0.6, 0.26, 2],
      [0.2, 1.05, 0.2, 1],
      [0.8, 1.3, 0.18, 0]
    ];

    return {
      pal: ['#f5a8d9', '#c79ff5', '#f8c8a4', '#fff0fa', '#a5c8f2', '#5a7fc4', '#8e6bd0'],
      ink: '#3a2346',
      bg(g, w, hgt) {
        grad(g, w, hgt, [
          [0, '#14466a'],
          [0.4, '#0b2741'],
          [1, '#040b18']
        ]);
        glow(g, w * 0.5, 0, hgt * 0.9, '#4fa0e030');
      },
      f(x, y, t, A, o, i, j) {
        for (let k = 0; k < 4; k++) {
          const J = JELLY[k];
          const s = J[2];
          const cx = A * J[0] + 0.03 * Math.sin(t * 0.17 + k * 2);
          const cy = wrap(J[1] - t * 0.011 * (1 + k * 0.15), 1.6) - 0.25;
          const dx = x - cx;
          if (Math.abs(dx) > s * 0.75) continue;
          const dy = y - cy;
          if (dy < -s * 0.6 || dy > s * 1.9) continue;
          const u = dx / s;
          const v = dy / s;
          const p = 0.5 + 0.5 * Math.sin(t * 1.7 + k * 2.3);
          const rx = 0.48 * (1 + 0.1 * p);
          const ry = 0.52 * (1 - 0.12 * p);
          if (v < 0.06) {
            const e = (u / rx) ** 2 + ((v - 0.06) / ry) ** 2;
            if (e < 1) {
              o.t = 1;
              o.c = e < 0.28 ? 3 : J[3];
              return;
            }
            if (e < 1.7) {
              o.v = (1.7 - e) * 0.7;
              o.c = J[3];
              return;
            }
            continue;
          }
          if (v < 0.14 && Math.abs(u) < rx * (1 - (v - 0.06) * 2)) {
            o.v = 0.9;
            o.c = J[3];
            o.g = 12;
            return;
          }
          const arm = Math.sin(v * 6 - t * 1.6 + k) * 0.05;
          if (v < 0.85 && Math.abs(u - arm) < 0.07 * (1 - v) + (o.cw / s) * 0.4) {
            o.v = 0.9 - 0.5 * v;
            o.c = 3;
            return;
          }
          for (let n = 0; n < 6; n++) {
            const u0 = -0.4 + n * 0.16;
            const len = 1.2 + 0.5 * hash(k, n);
            if (v > len) continue;
            const w = Math.sin(v * 8 - t * 2.1 + n * 1.3 + k) * 0.08 * v;
            if (Math.abs(u - u0 - w) < (o.cw / s) * 0.55) {
              o.v = (1 - v / len) * 0.85 + 0.15;
              o.c = J[3];
              o.g = hash(n, j) > 0.55 ? 16 : -1;
              return;
            }
          }
        }
        const jj = j - Math.floor(t * (0.8 + hash(i, 0) * 1.4) + hash(i, 1) * 40);
        if (hash(i, jj) > 0.98) {
          o.v = 0.35;
          o.c = 4;
          o.g = 1;
        } else if (hash(i, j) > 0.994) {
          o.v = 0.2;
          o.c = 5;
        }
      }
    };
  }
};
