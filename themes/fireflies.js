/*
 * Theme #08: Fireflies (夏夜萤火)
 * Scene algorithm derived from Mix4o445/antigravity-ascii-wallpapers (MIT License, Copyright (c) 2026 Mix4o445).
 */
'use strict';

module.exports = {
  id: 'fireflies',
  order: 8,
  name: 'Fireflies',
  nameZh: '夏夜萤火',
  shortName: 'Fireflies',
  shortNameZh: '萤火',
  light: false,
  description: 'Warm forest night filled with drifting golden fireflies and swaying meadow grass',
  descriptionZh: '静谧森林夏夜、点点流萤微光与随风轻拂的草坡',
  sky: '#071a17',
  floor: '#102b21',
  beam: '#1b493a',
  chrome: '#0a1c17',
  panel: '#0b1b15',
  card: '#172c22',
  fg: '#f0f2df',
  muted: '#b9c8ad',
  border: '#425e48',
  accent: '#d5e59d',
  ink: '#d6df9c',
  glyph: '#374c2c',

  createScene(h) {
    const { hash, noise, fbm, grad, glow, PX, PY, PZ } = h;
    const FTREES = [
      [0.02, -0.05, 0.24],
      [0.98, 0, 0.22],
      [0.13, 0.2, 0.15],
      [0.88, 0.28, 0.13]
    ];

    return {
      pal: ['#fbffb8', '#d8ef6f', '#7f9e3c', '#04100b', '#0a1d15', '#4f8a55', '#123224'],
      ink: '#020906',
      bg(g, w, hgt) {
        grad(g, w, hgt, [
          [0, '#0b2a26'],
          [0.6, '#16392f'],
          [1, '#1e4433']
        ]);
        glow(g, w * 0.5, hgt * 0.7, hgt * 0.8, '#9cd07a22');
      },
      pre(t, A, o) {
        const exp = 3 - 1.6 * ((o && o.e) || 0);
        for (let k = 0; k < 30; k++) {
          PX[k] = hash(k, 1) * A + 0.06 * Math.sin(t * 0.27 * (1 + hash(k, 3)) + k);
          PY[k] = 0.1 + 0.74 * hash(k, 2) + 0.05 * Math.cos(t * 0.23 * (1 + hash(k, 5)) + k * 1.7);
          PZ[k] = Math.pow(0.5 + 0.5 * Math.sin(t * (0.7 + hash(k, 4) * 0.8) + k * 3), exp);
        }
      },
      f(x, y, t, A, o, i, j) {
        let best = 0;
        for (let k = 0; k < 30; k++) {
          const dx = x - PX[k];
          if (dx > 0.08 || dx < -0.08) continue;
          const dy = y - PY[k];
          if (dy > 0.08 || dy < -0.08) continue;
          const gl = PZ[k];
          if (gl < 0.04) continue;
          const d = Math.hypot(dx, dy);
          if (d < o.ch * 0.5) {
            o.t = gl > 0.3 ? 1 : 0;
            o.c = 0;
            o.v = gl;
            o.g = o.t ? -1 : 19;
            return;
          }
          if (d < 0.075) best = Math.max(best, gl * (1 - d / 0.075) ** 2);
        }
        if (best > 0.05) {
          o.v = Math.min(0.55, best * 1.2);
          o.c = best > 0.3 ? 1 : 2;
          o.g = best > 0.3 ? -1 : hash(i, j) > 0.5 ? 1 : 2;
          return;
        }
        for (let k = 0; k < FTREES.length; k++) {
          const T = FTREES[k];
          const dx = x - A * T[0];
          const r = T[2];
          if (Math.abs(dx) > r * 1.1) continue;
          if (Math.abs(dx) < r * 0.1 && y > T[1] + r) {
            o.t = 1;
            o.c = 3;
            return;
          }
          const e = (dx / r) ** 2 + ((y - T[1] - r * 0.6) / (r * 1.7)) ** 2;
          if (e < 1 && fbm(x * 8 + k, y * 8) > 0.3 + e * 0.25) {
            o.t = 1;
            o.c = e > 0.6 ? 4 : 3;
            return;
          }
        }
        const hill = 0.82 - 0.08 * fbm(x * 3.5, 2.3);
        if (y > hill) {
          if (y < hill + 0.035) {
            const hh = hash(i, j);
            const lean = Math.sin(t * 0.8 + x * 6);
            if (hh < 0.35) return;
            o.v = 0.75;
            o.c = 5;
            o.g = hh > 0.8 ? 20 : lean > 0.3 ? 17 : lean < -0.3 ? 18 : 16;
            return;
          }
          o.t = 1;
          o.c = y > 0.93 ? 3 : 4;
          return;
        }
        if (y > 0.45 && noise(x * 3 + t * 0.03, y * 4) > 0.7) {
          o.v = 0.2;
          o.c = 6;
        }
      }
    };
  }
};
