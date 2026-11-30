/*
 * Theme #03: Honu Lagoon (海龟泻湖)
 * Scene algorithm derived from Mix4o445/antigravity-ascii-wallpapers (MIT License, Copyright (c) 2026 Mix4o445).
 */
'use strict';

module.exports = {
  id: 'lagoon',
  order: 3,
  name: 'Honu Lagoon',
  nameZh: '海龟泻湖',
  shortName: 'Lagoon',
  shortNameZh: '泻湖',
  light: false,
  description: 'Sunlit tropical lagoon with swimming sea turtles, kelp, and rising bubbles',
  descriptionZh: '热带浅滩光束、悠游海龟、随波海草与上升气泡',
  sky: '#286f70',
  floor: '#084d63',
  beam: '#45e0d9',
  chrome: '#1d6666',
  panel: '#103c45',
  card: '#225560',
  fg: '#effaf6',
  muted: '#bfdfdb',
  border: '#49868a',
  accent: '#a2e2c2',
  ink: '#e3dcaa',
  glyph: '#375957',

  createScene(h) {
    const { hash, noise, wrap, grad, PX, PY } = h;

    function turtle(x, y, cx, cy, ang, s, t, seed, o) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > s * s * 0.75) return false;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const u = (dx * ca + dy * sa) / s;
      const v = (-dx * sa + dy * ca) / s;
      const e = (u / 0.55) ** 2 + (v / 0.42) ** 2;
      if (e < 1) {
        o.t = 1;
        o.c =
          e > 0.72
            ? 2
            : Math.sin(u * 13) + Math.sin(v * 13 + u * 6) > 0.9
              ? 2
              : e < 0.25 && u > -0.1
                ? 8
                : 1;
        return true;
      }
      if (((u - 0.68) / 0.17) ** 2 + (v / 0.12) ** 2 < 1) {
        o.t = 1;
        o.c = 3;
        return true;
      }
      const flap = Math.sin(t * 1.5 + seed) * 0.45;
      for (let k = -1; k <= 1; k += 2) {
        for (let f = 0; f < 2; f++) {
          const pu = f ? -0.38 : 0.22;
          const pv = k * (f ? 0.28 : 0.34);
          const th = k * (f ? 2.6 + flap * 0.3 : 2.1 + flap);
          const len = f ? 0.24 : 0.5;
          const wd = f ? 0.08 : 0.12;
          const a = (u - pu) * Math.cos(th) + (v - pv) * Math.sin(th);
          const p = -(u - pu) * Math.sin(th) + (v - pv) * Math.cos(th);
          if (a > 0 && a < len && Math.abs(p) < wd * (1 - (a / len) * 0.8)) {
            o.t = 1;
            o.c = 3;
            return true;
          }
        }
      }
      return false;
    }

    return {
      pal: [
        '#b4f5ec',
        '#cdb75a',
        '#7f8c3c',
        '#e0cb72',
        '#43a693',
        '#e9fffb',
        '#e2617f',
        '#f3e7c9',
        '#e7d58a',
        '#d9c99a'
      ],
      ink: '#2f4a3a',
      bg(g, w, hgt) {
        grad(g, w, hgt, [
          [0, '#3a9290'],
          [0.45, '#196a73'],
          [1, '#063f55']
        ]);
        for (let k = 0; k < 4; k++) {
          const x = w * (0.1 + k * 0.27);
          const s = g.createLinearGradient(x, 0, x + w * 0.12, hgt);
          s.addColorStop(0, '#9ff5ea30');
          s.addColorStop(1, '#9ff5ea00');
          g.fillStyle = s;
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x + w * 0.06, 0);
          g.lineTo(x + w * 0.2, hgt);
          g.lineTo(x + w * 0.08, hgt);
          g.fill();
        }
      },
      pre(t, A) {
        for (let k = 0; k < 9; k++) {
          PX[k] = hash(k, 1) * A + 0.012 * Math.sin(t * 1.3 + k);
          PY[k] = 1.05 - wrap(t * 0.05 * (1 + hash(k, 2)) + hash(k, 4), 1.3);
        }
      },
      f(x, y, t, A, o) {
        for (let k = 0; k < 9; k++) {
          if (Math.abs(x - PX[k]) < o.cw * 0.5 && Math.abs(y - PY[k]) < o.ch * 0.5) {
            o.g = 15;
            o.c = 5;
            o.v = 0.85;
            return;
          }
        }
        if (
          turtle(
            x,
            y,
            A * 0.8 + 0.09 * Math.sin(t * 0.06),
            0.3 + 0.08 * Math.sin(t * 0.09),
            Math.atan2(0.0072 * Math.cos(t * 0.09), 0.0054 * Math.cos(t * 0.06)),
            0.27,
            t,
            0,
            o
          )
        ) {
          return;
        }
        if (
          turtle(
            x,
            y,
            A * 0.15 + 0.07 * Math.cos(t * 0.05),
            0.62 + 0.06 * Math.sin(t * 0.07),
            Math.atan2(0.0042 * Math.cos(t * 0.07), -0.0035 * Math.sin(t * 0.05)),
            0.19,
            t,
            2,
            o
          )
        ) {
          return;
        }
        {
          const dx = x - A * 0.92;
          const dy = y - 0.95;
          if ((dx / 0.13) ** 2 + (dy / 0.17) ** 2 < 1 && noise(x * 20, y * 20) > 0.4) {
            o.t = 1;
            o.c = 6;
            return;
          }
        }
        {
          const dx = x - A * 0.06;
          const dy = y - 0.9;
          const r = Math.hypot(dx, dy);
          const a = Math.atan2(dy, dx) + t * 0.05;
          if (r < 0.055 * (0.45 + 0.55 * Math.abs(Math.cos(a * 2.5)))) {
            o.t = 1;
            o.c = 7;
            return;
          }
        }
        if (y > 0.62) {
          for (let k = 0; k < 11; k++) {
            const sx = hash(k, 7) * A;
            const hh = 0.14 + 0.22 * hash(k, 3);
            if (y < 1 - hh) continue;
            const q = (1 - y) / hh;
            const ph = q * 5 - t * 1.1 + k;
            const sway = Math.sin(ph) * 0.03 * q;
            if (Math.abs(x - sx - sway) < o.cw * 0.7) {
              const s = Math.cos(ph);
              o.g = s > 0.35 ? 17 : s < -0.35 ? 18 : 16;
              o.c = 4;
              o.v = 0.9;
              return;
            }
          }
        }
        if (y > 0.955 + 0.02 * Math.sin(x * 5)) {
          o.t = 1;
          o.c = 9;
          return;
        }
        const n1 = noise(x * 6 + t * 0.13, y * 6 - t * 0.09);
        const n2 = noise(x * 6 - t * 0.1 + 9.3, y * 6 + t * 0.07 + 4.1);
        const w = 1 - Math.abs(n1 - n2) * 7;
        if (w > 0.45) {
          o.v = (w - 0.45) * 1.6 * (1.1 - y * 0.6);
          o.c = 0;
        }
      }
    };
  }
};
