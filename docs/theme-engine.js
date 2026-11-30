/*
 * Antigravity Themes — Browser Showcase Engine Bundle
 * Directly assembled from src/scene-core.js + themes/*.js (8 curated themes).
 * Scene algorithms derived from Mix4o445/antigravity-ascii-wallpapers (MIT License).
 */
(function (root) {
  'use strict';
  var sceneCoreMod = (function () {
    var module = { exports: {} };
    var exports = module.exports;
/*
 * Antigravity Themes — Procedural ASCII Canvas Scene Engine
 *
 * Derived from Mix4o445/antigravity-ascii-wallpapers (MIT License)
 * Copyright (c) 2026 Mix4o445
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * Modularized and trimmed for antigravity-themes (8 curated themes + extensible
 * external theme registry).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.__AGY_SCENE_CORE__ = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // 0..11 is the luminance density ramp; 12+ are directional/special glyphs picked directly by scenes.
  const SPECIAL = "v^~o|/\\@',zZ";
  const GLYPHS = {
    ascii: ' .:-=+*tx%S#' + SPECIAL,
    braille: ' ⠁⠃⠇⠏⠟⠿⡿⣿▊▉█' + SPECIAL,
    blocks: ' ·∙░▒▓█▀▄▌▐█' + SPECIAL,
    katakana: ' ｡･ｰ+=*ﾅﾓﾐｼ#' + SPECIAL
  };
  const GLYPH_MODES = ['ascii', 'braille', 'blocks', 'katakana'];
  const SCALES = { fine: 11, normal: 14, chunky: 18 };
  const SCALE_MODES = ['fine', 'normal', 'chunky'];

  const hash = (x, y) => {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  const noise = (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi);
    const b = hash(xi + 1, yi);
    const c = hash(xi, yi + 1);
    const d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };

  const fbm = (x, y) =>
    noise(x, y) * 0.57 +
    noise(x * 2.03 + 17.1, y * 2.03 + 9.7) * 0.29 +
    noise(x * 4.07 + 3.3, y * 4.07 + 41.9) * 0.14;

  const tri = (x) => 1 - Math.abs(2 * (x - Math.floor(x)) - 1);
  const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const sm = (a, b, v) => {
    const n = sat((v - a) / (b - a));
    return n * n * (3 - 2 * n);
  };
  const wrap = (v, m) => ((v % m) + m) % m;

  function normalizeHex6(color, fallback) {
    const raw = typeof color === 'string' ? color.trim() : '';
    const m3 = raw.match(/^#([0-9a-f]{3})$/i);
    if (m3) {
      const s = m3[1];
      return '#' + s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    }
    const m6 = raw.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i);
    if (m6) return '#' + m6[1];
    return fallback || '#0b1826';
  }

  function withHexAlpha(color, alphaHex) {
    return normalizeHex6(color, '#45e0d9') + alphaHex;
  }

  const grad = (g, w, h, stops) => {
    const s = g.createLinearGradient(0, 0, 0, h);
    for (let k = 0; k < stops.length; k++) {
      s.addColorStop(stops[k][0], stops[k][1]);
    }
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
  };

  const glow = (g, x, y, r, color) => {
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, color);
    s.addColorStop(1, withHexAlpha(color, '00'));
    g.fillStyle = s;
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  };

  const stars = (o, i, j, t, c, y, top) => {
    const limit = top === undefined ? 0.6 : top;
    const h = hash(i, j);
    if (y < limit && h > 0.987) {
      o.v = (h > 0.997 ? 0.9 : 0.35) * (0.6 + 0.4 * Math.sin(t * 1.7 + h * 80));
      o.c = c;
      o.g = h > 0.997 ? 6 : 1;
      return true;
    }
    return false;
  };

  function createFallbackScene(theme) {
    const t = theme || {};
    const pal = [
      normalizeHex6(t.accent, '#7cf2b4'),
      normalizeHex6(t.ink || t.fg, '#e9f4f2'),
      normalizeHex6(t.beam, '#45e0d9'),
      normalizeHex6(t.muted, '#a9c4c4'),
      normalizeHex6(t.border, '#35506a')
    ];
    return {
      pal,
      ink: normalizeHex6(t.glyph || t.sky, '#10202e'),
      inkA: t.light ? 0.34 : 0.48,
      bg(g, w, h, th) {
        grad(g, w, h, [
          [0, normalizeHex6(th && th.sky, '#0b1826')],
          [1, normalizeHex6(th && th.floor, '#16283a')]
        ]);
        glow(g, w * 0.72, h * 0.32, h * 0.75, withHexAlpha(th && th.beam, '28'));
      },
      f(x, y, time, A, o, i, j) {
        const wave = Math.sin(x * 3.4 - time * 0.35 + fbm(x * 2.2, y * 2.4) * 3.2);
        const ridge = 0.78 - 0.08 * Math.sin(x * 2.1 + 0.5) - 0.03 * noise(x * 5, 2);
        if (y > ridge) {
          o.t = 1;
          o.c = y - ridge < 0.03 ? 0 : 4;
          return;
        }
        if (wave > 0.52) {
          o.v = Math.min(1, (wave - 0.52) * 1.8 * (1 + 0.3 * (o.e || 0)));
          o.c = wave > 0.82 ? 0 : 2;
          o.g = wave > 0.75 ? 14 : -1;
          return;
        }
        stars(o, i, j, time, 1, y, 0.72);
      }
    };
  }

  function createSceneEngine(options) {
    const opts = options || {};
    const createCanvasFn =
      typeof opts.createCanvas === 'function'
        ? opts.createCanvas
        : () => document.createElement('canvas');

    // Per-frame particle buffers shared by scenes during pre() -> f() pass.
    const PX = new Float64Array(64);
    const PY = new Float64Array(64);
    const PZ = new Float64Array(64);

    const helpers = {
      GLYPHS,
      SCALES,
      hash,
      noise,
      fbm,
      tri,
      sat,
      sm,
      wrap,
      grad,
      glow,
      stars,
      withHexAlpha,
      normalizeHex6,
      PX,
      PY,
      PZ
    };

    const scenes = new Map();
    const cache = new WeakMap();
    const atlases = new Map();
    const MAX_ATLASES = 32;
    const o = { v: 0, c: 0, t: 0, g: -1, cw: 0, ch: 0, e: 0, p: 0 };
    const ALPHA = [0.45, 0.65, 0.85, 1];
    const DIM = [0.22, 0.5, 0.66, 1];
    const TG = [2, 2, 7, 7, 9, 10, 1, 8];
    let sceneRevision = 0;

    function registerScene(id, defOrFactory, themeMeta) {
      if (!id || typeof id !== 'string') {
        throw new Error('Scene id must be a non-empty string');
      }
      let sc = null;
      if (typeof defOrFactory === 'function') {
        sc = defOrFactory(helpers);
      } else if (defOrFactory && typeof defOrFactory === 'object' && typeof defOrFactory.f === 'function') {
        sc = Object.assign({}, defOrFactory);
      } else if (themeMeta && themeMeta.baseScene && scenes.has(themeMeta.baseScene)) {
        const base = scenes.get(themeMeta.baseScene);
        sc = Object.assign({}, base, {
          pal: Array.isArray(themeMeta.pal) && themeMeta.pal.length > 0 ? themeMeta.pal.slice() : base.pal,
          ink: themeMeta.ink || base.ink,
          inkA: typeof themeMeta.inkA === 'number' ? themeMeta.inkA : base.inkA
        });
      } else {
        sc = createFallbackScene(themeMeta || {});
      }

      if (!sc || typeof sc.f !== 'function' || !Array.isArray(sc.pal) || sc.pal.length === 0) {
        throw new Error(`Invalid scene definition for "${id}"`);
      }

      sc.__rev = ++sceneRevision;
      scenes.set(id, sc);
      // Invalidate any cached atlases for this scene id
      for (const key of Array.from(atlases.keys())) {
        if (key.startsWith(id + '|')) {
          atlases.delete(key);
        }
      }
      return sc;
    }

    function unregisterScene(id) {
      const removed = scenes.delete(id);
      if (removed) {
        for (const key of Array.from(atlases.keys())) {
          if (key.startsWith(id + '|')) {
            atlases.delete(key);
          }
        }
      }
      return removed;
    }

    function getScene(id) {
      return scenes.get(id) || null;
    }

    function hasScene(id) {
      return scenes.has(id);
    }

    function listSceneIds() {
      return Array.from(scenes.keys());
    }

    function atlasFor(id, sc, theme, aw, ah, glyphs) {
      const ch = GLYPHS[glyphs] || GLYPHS.ascii;
      const key = id + '|' + (sc.__rev || 0) + '|' + glyphs + '|' + aw + '|' + ah;
      let a = atlases.get(key);
      if (a) {
        atlases.delete(key);
        atlases.set(key, a);
        return a;
      }
      if (atlases.size >= MAX_ATLASES) {
        atlases.delete(atlases.keys().next().value);
      }
      a = createCanvasFn();
      a.width = ch.length * aw;
      a.height = (sc.pal.length + 1) * ah;
      const g = a.getContext('2d');
      g.font = `${Math.max(4, Math.round(ah * 0.74))}px "SF Mono", Menlo, Monaco, Consolas, "Cascadia Mono", monospace`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const rows = sc.pal.concat([sc.ink || (theme && theme.glyph) || '#203040']);
      for (let r = 0; r < rows.length; r++) {
        g.fillStyle = rows[r];
        for (let c = 1; c < ch.length; c++) {
          g.fillText(ch[c], c * aw + aw / 2, r * ah + ah * 0.54);
        }
      }
      atlases.set(key, a);
      return a;
    }

    function background(w, h, theme, sc, k, cw, ch) {
      const c = createCanvasFn();
      c.width = Math.ceil(w * k);
      c.height = Math.ceil(h * k);
      const g = c.getContext('2d');
      g.scale(k, k);
      if (sc.bg) {
        sc.bg(g, w, h, theme);
      } else {
        grad(g, w, h, [
          [0, normalizeHex6(theme && theme.sky, '#0b1826')],
          [1, normalizeHex6(theme && theme.floor, '#16283a')]
        ]);
      }

      const beamColor = normalizeHex6(theme && theme.beam, '#45e0d9');
      const beam = (x, bw, a) => {
        const b = g.createLinearGradient(x, 0, x + bw, 0);
        const hex = Math.round(a * 255).toString(16).padStart(2, '0');
        b.addColorStop(0, beamColor + '00');
        b.addColorStop(0.4, beamColor + hex);
        b.addColorStop(0.6, beamColor + hex);
        b.addColorStop(1, beamColor + '00');
        g.fillStyle = b;
        g.fillRect(x, 0, bw, h);
      };

      const a = theme && theme.light ? 0.3 : 0.16;
      beam(-w * 0.1, w * 0.28, a);
      beam(w * 0.82, w * 0.28, a);

      if (ch >= 8) {
        g.strokeStyle = theme && theme.light ? '#ffffff' : beamColor;
        g.lineWidth = 1 / k;
        for (let x = 0; x < w; x += cw) {
          g.globalAlpha = 0.025 + 0.06 * Math.min(1, Math.abs(x - w / 2) / (w / 2)) ** 2;
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x, h);
          g.stroke();
        }
        g.globalAlpha = 0.022;
        for (let y = 0; y < h; y += ch) {
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(w, y);
          g.stroke();
        }
      }
      return c;
    }

    function drawAsciiScene(ctx, width, height, theme, seconds, strength, calm, fx) {
      if (!ctx || !(width > 0 && height > 0)) return;
      const safeStrength = strength === undefined ? 1 : strength;
      const glyphs = fx && fx.glyphs && GLYPHS[fx.glyphs] ? fx.glyphs : 'ascii';
      const themeObj = theme && typeof theme === 'object' ? theme : { id: String(theme || 'lagoon') };
      const sceneId = themeObj.id;
      let sc = scenes.get(sceneId);
      if (!sc) {
        sc = scenes.get('lagoon') || scenes.values().next().value || createFallbackScene(themeObj);
      }

      const transform = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
      const k = (transform && transform.a) || 1;
      const base = height > 220 ? (SCALES[fx && fx.scale] || 14) : Math.max(3.5, height / 24);
      const ah = Math.max(3, Math.round(base * k));
      const aw = Math.max(2, Math.round(base * 0.66 * k));
      const cw = aw / k;
      const ch = ah / k;
      const cols = Math.ceil(width / cw);
      const rows = Math.ceil(height / ch);
      const n = cols * rows;
      const A = width / height;
      const half = A / 2;
      const gap = aw >= 6 ? 1 : 0;

      let st = cache.get(ctx);
      if (!st) {
        st = {};
        cache.set(ctx, st);
      }

      const key = width + '|' + height + '|' + sceneId + '|' + (sc.__rev || 0) + '|' + k + '|' + glyphs + '|' + base;
      if (st.key !== key) {
        st.key = key;
        st.frameKey = '';
        st.bg = background(width, height, themeObj, sc, k, cw, ch);
        st.K = new Int32Array(n).fill(-1);
        st.V = new Float32Array(n);
        st.C = new Uint8Array(n);
        st.T = new Uint8Array(n);
        st.G = new Int8Array(n);
        st.layer = st.layer || createCanvasFn();
        st.layer.width = cols * aw;
        st.layer.height = rows * ah;
        st.lg = st.layer.getContext('2d');
        st.atlas = atlasFor(sceneId, sc, themeObj, aw, ah, glyphs);
      }

      const energy = (fx && fx.energy) || 0;
      const pulse = (fx && fx.pulse) || 0;
      const frameKey =
        seconds +
        '|' +
        (calm ? calm.l + ',' + calm.r + ',' + (calm.t == null ? '' : calm.t) : '') +
        '|' +
        energy +
        '|' +
        pulse;

      if (st.frameKey !== frameKey) {
        st.frameKey = frameKey;
        const K = st.K;
        const lg = st.lg;
        const atlas = st.atlas;
        const pal = sc.pal;
        const inkRow = pal.length;
        const phase = Math.floor(seconds * 2.2);

        o.cw = cw / height;
        o.ch = ch / height;
        o.e = energy;
        o.p = pulse;
        if (typeof sc.pre === 'function') {
          sc.pre(seconds, A, o);
        }

        const cl = calm ? calm.l / height : -1;
        const cr = calm ? calm.r / height : -1;
        const topH = calm && calm.t != null ? calm.t / height : height > 220 ? 38 / height : 0;
        const glowUp = 1 + 0.35 * energy;
        const fp = pulse;
        const rx = cl >= 0 && cr > cl ? (cl + cr) / 2 : half;
        const ry = 0.92;
        const rr = (1 - fp * fp) * Math.hypot(Math.max(rx, A - rx), ry) * 1.05;
        const band = 0.07;
        const amp = 0.45 + 0.75 * fp;
        const V = st.V;
        const C = st.C;
        const T = st.T;
        const G = st.G;

        // Pass 1: sample procedural scene for every grid cell
        for (let j = 0, p = 0; j < rows; j++) {
          const y = ((j + 0.5) * ch) / height;
          for (let i = 0; i < cols; i++, p++) {
            const x = ((i + 0.5) * cw) / height;
            o.v = 0;
            o.c = 0;
            o.t = 0;
            o.g = -1;
            sc.f(x, y, seconds, A, o, i, j);
            if (fp > 0 && !o.t) {
              const d = Math.hypot(x - rx, y - ry);
              const q = Math.max(
                1 - Math.abs(d - rr) / band,
                0.55 * (1 - Math.abs(d - rr * 0.72) / band)
              );
              if (q > 0) {
                const rv = q * amp;
                if (rv > o.v) {
                  if (o.v < 0.06) o.c = 0;
                  o.v = rv;
                  o.g = -1;
                }
              }
            }
            V[p] = o.v;
            C[p] = o.c;
            T[p] = o.t ? 1 : 0;
            G[p] = o.g;
          }
        }

        const cls = (q) => (T[q] ? C[q] : V[q] * glowUp > 0.3 ? 32 + C[q] : -1);

        // Pass 2: render full tiles outside the conversation column, calm line-sketch behind it
        for (let j = 0, p = 0; j < rows; j++) {
          const y = ((j + 0.5) * ch) / height;
          const ey = topH > 0 ? sm(0, 0.035, y - topH) : 1;
          for (let i = 0; i < cols; i++, p++) {
            const x = ((i + 0.5) * cw) / height;
            const ex =
              cl < 0
                ? sm(A * 0.17, A * 0.33, Math.abs(x - half))
                : sm(-0.01, 0.1, Math.max(cl - x, x - cr));
            const sketch = ex < 1 && hash(i * 7 + 3, j * 11 + 5) >= ex;
            let tile = T[p];
            let c = C[p];
            let g = 0;
            let b = 3;
            let dl = 3;

            if (sketch) {
              tile = 0;
              const me = cls(p);
              if (me >= 0) {
                const up = j > 0 && cls(p - cols) !== me;
                const dn = j < rows - 1 && cls(p + cols) !== me;
                const lf = i > 0 && cls(p - 1) !== me;
                const rt = i < cols - 1 && cls(p + 1) !== me;
                c = me & 31;
                const sides = up + dn + lf + rt;
                if (sides > 2) {
                  g = 1;
                  dl = 1;
                } else if (sides) {
                  g =
                    (up && lf) || (dn && rt)
                      ? 17
                      : (up && rt) || (dn && lf)
                        ? 18
                        : up || dn
                          ? 3
                          : 16;
                  dl = 1;
                } else if (me < 32 && (i + 2 * j) % 4 === 0) {
                  g = 1;
                  b = 2;
                  dl = 0;
                }
              }
              if (ey < 1 && hash(i, j * 3) > ey) g = 0;
            } else {
              if (tile && hash(i * 3 + 1, j * 5 + 2) > ey * 1.8) {
                tile = 0;
                V[p] = 0.5;
                G[p] = hash(i, j) > 0.45 ? 2 : 1;
              }
              if (tile) {
                g =
                  G[p] >= 0
                    ? G[p]
                    : TG[
                        Math.floor(
                          hash(i + (hash(i, j + phase * 31) > 0.88 ? phase : 0), j) * TG.length
                        )
                      ];
              } else {
                const v = V[p] * glowUp * ey;
                g =
                  v < 0.06
                    ? 0
                    : G[p] >= 0
                      ? v > 0.12
                        ? G[p]
                        : 0
                      : Math.min(11, 1 + Math.floor(v * 11));
                b = v > 0.7 ? 3 : v > 0.45 ? 2 : v > 0.25 ? 1 : 0;
              }
            }

            if (ey <= 0) {
              g = 0;
              tile = 0;
            }

            const shade = tile && ((p * 2654435761) >>> 0) % 3 === 0 ? 1 : 0;
            const kk = g ? g | (c << 5) | (tile << 9) | (b << 10) | (shade << 12) | (dl << 13) : 0;
            if (kk === K[p]) continue;
            K[p] = kk;

            const X = i * aw;
            const Y = j * ah;
            const D = DIM[dl];
            lg.clearRect(X, Y, aw, ah);
            if (!g) continue;

            if (tile) {
              lg.globalAlpha = shade ? 0.78 : 0.94;
              lg.fillStyle = pal[c] || pal[0];
              lg.fillRect(X + gap, Y + gap, aw - gap, ah - gap);
              lg.globalAlpha = sc.inkA || 0.5;
              lg.drawImage(atlas, g * aw, inkRow * ah, aw, ah, X, Y, aw, ah);
            } else {
              lg.globalAlpha = ALPHA[b] * D;
              lg.drawImage(atlas, g * aw, c * ah, aw, ah, X, Y, aw, ah);
            }
          }
        }
      }

      ctx.save();
      ctx.globalAlpha = 1;
      ctx.drawImage(st.bg, 0, 0, width, height);
      ctx.globalAlpha = safeStrength;
      ctx.drawImage(st.layer, 0, 0, cols * cw, rows * ch);
      ctx.restore();
    }

    return {
      GLYPHS,
      GLYPH_MODES,
      SCALES,
      SCALE_MODES,
      helpers,
      registerScene,
      unregisterScene,
      getScene,
      hasScene,
      listSceneIds,
      drawAsciiScene,
      createFallbackScene
    };
  }

  return {
    GLYPHS,
    GLYPH_MODES,
    SCALES,
    SCALE_MODES,
    createSceneEngine,
    createFallbackScene,
    normalizeHex6,
    withHexAlpha
  };
});

    return module.exports;
  })();

  var BUILTIN_THEMES = [
  (function () {
    var module = { exports: {} };
    var exports = module.exports;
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

    return module.exports;
  })(),
  (function () {
    var module = { exports: {} };
    var exports = module.exports;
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

    return module.exports;
  })(),
  (function () {
    var module = { exports: {} };
    var exports = module.exports;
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

    return module.exports;
  })(),
  (function () {
    var module = { exports: {} };
    var exports = module.exports;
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

    return module.exports;
  })(),
  (function () {
    var module = { exports: {} };
    var exports = module.exports;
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

    return module.exports;
  })(),
  (function () {
    var module = { exports: {} };
    var exports = module.exports;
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

    return module.exports;
  })(),
  (function () {
    var module = { exports: {} };
    var exports = module.exports;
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

    return module.exports;
  })(),
  (function () {
    var module = { exports: {} };
    var exports = module.exports;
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

    return module.exports;
  })()
  ];

  var engine = sceneCoreMod.createSceneEngine();
  for (var i = 0; i < BUILTIN_THEMES.length; i++) {
    var t = BUILTIN_THEMES[i];
    if (t && typeof t.createScene === 'function') {
      engine.registerScene(t.id, t.createScene);
    }
  }

  root.__AGY_SHOWCASE_ENGINE__ = {
    engine: engine,
    themes: BUILTIN_THEMES,
    drawAsciiScene: engine.drawAsciiScene,
    GLYPH_MODES: sceneCoreMod.GLYPH_MODES,
    SCALE_MODES: sceneCoreMod.SCALE_MODES
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
