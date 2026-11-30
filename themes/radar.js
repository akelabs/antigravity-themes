/*
 * Theme #31: Radar Scope (复古雷达)
 * Scene algorithm derived from Mix4o445/antigravity-ascii-wallpapers (MIT License, Copyright (c) 2026 Mix4o445).
 */
'use strict';

module.exports = {
  id: 'radar',
  order: 31,
  name: 'Radar Scope',
  nameZh: '复古雷达',
  shortName: 'Radar',
  shortNameZh: '雷达',
  light: false,
  description: 'Warm amber phosphor CRT radar sweep paired with a live dual-trace oscilloscope',
  descriptionZh: '琥珀荧光 CRT 雷达扫描盘、目标回波与左侧示波器波形',
  sky: '#0c0702',
  floor: '#160c03',
  beam: '#6a4612',
  chrome: '#0e0803',
  panel: '#110a04',
  card: '#22160a',
  fg: '#fff2c4',
  muted: '#d4b880',
  border: '#4a3210',
  accent: '#ffc24a',
  ink: '#ffc24a',
  glyph: '#2e1e08',

  createScene(h) {
    const { hash, wrap, grad, glow, PX, PY, PZ } = h;
    const radarWave = (x, q) => 0.5 + 0.13 * Math.sin(x * 16 - q * 3) * Math.sin(x * 2.4 + q * 0.7);

    return {
      pal: ['#fff2c4', '#ffc24a', '#c8861c', '#6a4612', '#2e1e08', '#ff7a3a'],
      ink: '#0a0602',
      bg(g, w, hgt) {
        grad(g, w, hgt, [
          [0, '#0c0702'],
          [1, '#160c03']
        ]);
        glow(g, w - hgt * 0.42, hgt * 0.5, hgt * 0.45, '#ffb04a14');
      },
      pre(t, A) {
        for (let k = 0; k < 7; k++) {
          const a = hash(k, 1) * 6.283 + t * 0.02 * (hash(k, 2) - 0.5);
          const r = 0.08 + 0.3 * hash(k, 3);
          PX[k] = A - 0.42 + r * Math.cos(a);
          PY[k] = 0.5 + r * Math.sin(a);
          PZ[k] = a;
        }
      },
      f(x, y, t, A, o, i, j) {
        const scan = j % 2 ? 0.75 : 1;
        const cx = A - 0.42;
        const dx = x - cx;
        const dy = y - 0.5;
        const r = Math.hypot(dx, dy);
        const sw = wrap(t * 1.1, 6.283);
        if (r < 0.4) {
          const lag = wrap(sw - wrap(Math.atan2(dy, dx), 6.283), 6.283);
          for (let k = 0; k < 7; k++) {
            if (Math.abs(x - PX[k]) < o.cw * 0.6 && Math.abs(y - PY[k]) < o.ch * 0.5) {
              const age = wrap(sw - wrap(PZ[k], 6.283), 6.283);
              o.v = Math.max(0.15, 1 - age / 3.5);
              o.c = age < 0.4 ? 0 : 1;
              o.t = age < 0.25 ? 1 : 0;
              o.g = 19;
              return;
            }
          }
          if (lag < 0.03) {
            o.t = 1;
            o.c = 0;
            return;
          }
          if (lag < 1.3) {
            const v = (1 - lag / 1.3) ** 2;
            if (v > 0.05) {
              o.v = v * 0.8 * scan;
              o.c = v > 0.5 ? 1 : 2;
              return;
            }
          }
          if (
            Math.abs(r - Math.round(r / 0.1) * 0.1) < 0.004 ||
            Math.abs(dx) < o.cw * 0.3 ||
            Math.abs(dy) < o.ch * 0.3
          ) {
            o.v = 0.4 * scan;
            o.c = 3;
            o.g = 1;
          }
          return;
        }
        if (Math.abs(r - 0.41) < 0.006) {
          o.v = 0.7;
          o.c = 2;
          return;
        }
        const L = 0.04;
        const R = A * 0.32;
        const inX = x > L && x < R;
        const inY = y > 0.25 && y < 0.75;
        if (inX && inY) {
          if (Math.abs(y - radarWave(x, t)) < o.ch * 0.6) {
            o.t = 1;
            o.c = 0;
            return;
          }
          if (Math.abs(y - radarWave(x, t - 0.12)) < o.ch * 0.6) {
            o.v = 0.55;
            o.c = 2;
            return;
          }
          if (wrap(x - L, 0.08) < o.cw * 0.5 || wrap(y - 0.25, 0.05) < o.ch * 0.5) {
            o.v = 0.3 * scan;
            o.c = 3;
            o.g = 1;
          }
          return;
        }
        if (inY && (Math.abs(x - L) < o.cw * 0.5 || Math.abs(x - R) < o.cw * 0.5)) {
          o.v = 0.6;
          o.c = 2;
          o.g = 16;
          return;
        }
        if (inX && (Math.abs(y - 0.25) < o.ch * 0.5 || Math.abs(y - 0.75) < o.ch * 0.5)) {
          o.v = 0.6;
          o.c = 2;
          o.g = 3;
          return;
        }
        if (inX && y > 0.8 && y < 0.9) {
          const hh = hash(i, j + Math.floor(t * 3));
          if (hh > 0.45) {
            o.v = 0.6 * scan;
            o.c = hh > 0.9 ? 5 : 1;
            o.g = 3 + Math.floor(hh * 8);
          }
        }
      }
    };
  }
};
