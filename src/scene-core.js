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
