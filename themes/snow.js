/*
 * Theme #12: Snowfall (冬日落雪)
 * Scene algorithm derived from Mix4o445/antigravity-ascii-wallpapers (MIT License, Copyright (c) 2026 Mix4o445).
 */
'use strict';

module.exports = {
  id: 'snow',
  order: 12,
  name: 'Snowfall',
  nameZh: '冬日落雪',
  shortName: 'Snow',
  shortNameZh: '落雪',
  light: true,
  description: 'Crisp light winter valley with falling snow, frosted pines, and a glowing cabin',
  descriptionZh: '清透浅色雪谷、纷飞雪花、霜林松柏与暖灯木屋',
  sky: '#c7d9e8',
  floor: '#eef4f9',
  beam: '#ffffff',
  chrome: '#d6e4ef',
  panel: '#f6fafd',
  card: '#f3f8fc',
  fg: '#1f3242',
  muted: '#4b6275',
  border: '#a9bfd0',
  accent: '#3a6f96',
  ink: '#ffffff',
  glyph: '#5e7d94',

  createScene(h) {
    const { hash, noise, fbm, tri, wrap, grad, PX, PY, PZ } = h;
    const PINES = [
      [0.06, 0.95, 0.5],
      [0.33, 0.97, 0.26],
      [-0.07, 0.94, 0.56],
      [-0.22, 0.98, 0.36],
      [-0.01, 0.9, 0.28]
    ];

    return {
      pal: [
        '#ffffff',
        '#20443a',
        '#2e5e4d',
        '#f7fbff',
        '#ffffff',
        '#dbe7f0',
        '#b3c8da',
        '#6b4b36',
        '#ffd27a',
        '#f4f8fc'
      ],
      ink: '#6f8ba1',
      inkA: 0.36,
      bg(g, w, hgt) {
        grad(g, w, hgt, [
          [0, '#9fbbd6'],
          [0.55, '#c4d7e8'],
          [1, '#e9f1f8']
        ]);
      },
      pre(t, A) {
        for (let k = 0; k < 64; k++) {
          const z = hash(k, 9);
          PX[k] = hash(k, 1) * A + 0.03 * Math.sin(t * (0.5 + z) + k);
          PY[k] = wrap(hash(k, 2) + t * (0.025 + 0.05 * z), 1.1) - 0.05;
          PZ[k] = z;
        }
      },
      f(x, y, t, A, o) {
        for (let k = 0; k < 64; k++) {
          if (Math.abs(x - PX[k]) < o.cw * 0.55 && Math.abs(y - PY[k]) < o.ch * 0.5) {
            const z = PZ[k];
            if (z > 0.62) {
              o.t = 1;
              o.c = 0;
            } else {
              o.g = z > 0.4 ? 6 : 1;
              o.c = 0;
              o.v = 1;
            }
            return;
          }
        }
        for (let k = 0; k < PINES.length; k++) {
          const P = PINES[k];
          const ph = P[2];
          const q = (y - P[1] + ph) / ph;
          if (q < 0 || q > 1) continue;
          const dx = x - (P[0] < 0 ? A + P[0] : P[0]);
          if (q > 0.86) {
            if (Math.abs(dx) < ph * 0.045) {
              o.t = 1;
              o.c = 7;
              return;
            }
            continue;
          }
          const tier = (q * 4.2) % 1;
          const hw = ph * 0.36 * (q * 0.75 + 0.25) * (0.62 + 0.38 * tier);
          if (Math.abs(dx) < hw) {
            o.t = 1;
            o.c = tier < 0.2 || (Math.abs(dx) > hw - 0.01 && tier < 0.4) ? 3 : dx < 0 ? 2 : 1;
            return;
          }
        }
        // Warm-lit alpine cabin
        {
          const cx = 0.21;
          const dx = x - cx;
          const base = 0.935;
          if (Math.abs(dx) < 0.07 && y < base && y > base - 0.1) {
            const ry = base - 0.065 - (0.07 - Math.abs(dx)) * 0.5;
            if (y < ry) {
              if (y > ry - 0.03) {
                o.t = 1;
                o.c = 3;
                return;
              }
            } else {
              o.t = 1;
              o.c = Math.abs(dx - 0.025) < 0.012 && y > base - 0.055 && y < base - 0.025 ? 8 : 7;
              return;
            }
          }
        }
        if (y > 0.93 + 0.015 * Math.sin(x * 3)) {
          o.t = 1;
          o.c = noise(x * 20, y * 20) > 0.6 ? 5 : 4;
          return;
        }
        const m = 0.7 - 0.2 * tri(x * 1.1 + 0.35) - 0.08 * tri(x * 2.9 + 0.1) - 0.02 * fbm(x * 8, 1);
        if (y > m) {
          o.t = 1;
          o.c = y < m + 0.05 + 0.03 * noise(x * 20, 3) ? 9 : 6;
        }
      }
    };
  }
};
