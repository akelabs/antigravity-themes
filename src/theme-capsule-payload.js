/*
 * Antigravity Themes — Renderer Payload (Theme Capsule + Floating Horizontal Preview Strip)
 *
 * Pure DOM + SVG + Canvas 2D implementation:
 *   - Strict CSP safe (native DOM/SVG node assembly, zero dynamic HTML injection or network calls)
 *   - Coexists cleanly with Antigravity Pulse ([data-agy-context-capsule="1"]) and CN localization
 *   - Desktop Electron + Web dual-environment support
 *
 * Visual scene engine and curated palettes derived from Mix4o445/antigravity-ascii-wallpapers
 * (MIT License, Copyright (c) 2026 Mix4o445).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    const mod = factory();
    if (typeof window !== 'undefined' && root.__AGY_SCENE_CORE__ && root.__AGY_BUILTIN_THEMES__) {
      mod.bootThemeCapsule(root.__AGY_SCENE_CORE__, root.__AGY_BUILTIN_THEMES__);
    } else {
      root.__AGY_THEME_PAYLOAD_FACTORY__ = mod;
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const THEME_CAPSULE_VERSION = '1.0.0';
  const STORAGE_KEY = 'agy_themes_prefs_v1';
  const STILL_FRAME_TIME = 4.2;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const EXCLUDED_GOOGLE_HOSTS = new Set([
    'www.google.com',
    'mail.google.com',
    'docs.google.com',
    'drive.google.com',
    'calendar.google.com',
    'meet.google.com',
    'maps.google.com',
    'photos.google.com',
    'play.google.com',
    'translate.google.com',
    'accounts.google.com',
    'myaccount.google.com',
    'pay.google.com',
    'admin.google.com',
    'console.cloud.google.com',
    'colab.research.google.com',
    'www.youtube.com',
    'music.youtube.com'
  ]);

  const I18N = {
    zh: {
      themeButtonOff: '主题',
      title: '主题预览',
      originalName: '原厂默认',
      originalShort: '默认',
      originalSub: '无壁纸',
      dark: '深色',
      light: '浅色',
      custom: '自定义',
      previewing: '试穿预览中',
      adjust: '微调',
      cancel: '取消',
      apply: '应用',
      glyphs: '字形',
      intensity: '强度',
      grid: '密度',
      recolor: '整窗换色',
      paused: '暂停动画',
      reactive: 'AI 运行提速',
      glyphAscii: 'ASCII',
      glyphBraille: '盲文点阵',
      glyphBlocks: '像素方块',
      glyphKatakana: '片假名',
      scaleFine: '精细',
      scaleNormal: '标准',
      scaleChunky: '粗粒',
      scrollLeft: '向左滚动主题',
      scrollRight: '向右滚动主题',
      tooltipPrefix: '主题：',
      tooltipOff: '原厂默认',
      triggerTooltipPrefix: '动态主题',
      statusRestored: '已还原原厂外观',
      statusApplied: '已应用主题',
      saveFailed: '保存偏好失败，已回退本地存储'
    },
    en: {
      themeButtonOff: 'Theme',
      title: 'Themes',
      originalName: 'Default (Off)',
      originalShort: 'Off',
      originalSub: 'Original',
      dark: 'Dark',
      light: 'Light',
      custom: 'Custom',
      previewing: 'Previewing',
      adjust: 'Adjust',
      cancel: 'Cancel',
      apply: 'Apply',
      glyphs: 'Glyphs',
      intensity: 'Intensity',
      grid: 'Density',
      recolor: 'Recolor UI',
      paused: 'Pause',
      reactive: 'React to AI',
      glyphAscii: 'ASCII',
      glyphBraille: 'Braille',
      glyphBlocks: 'Blocks',
      glyphKatakana: 'Katakana',
      scaleFine: 'Fine',
      scaleNormal: 'Normal',
      scaleChunky: 'Chunky',
      scrollLeft: 'Scroll themes left',
      scrollRight: 'Scroll themes right',
      tooltipPrefix: 'Theme: ',
      tooltipOff: 'Original',
      triggerTooltipPrefix: 'Animated Themes',
      statusRestored: 'Original appearance restored',
      statusApplied: 'Applied theme',
      saveFailed: 'Could not save to bridge; saved locally'
    }
  };

  function isExcludedWebHost() {
    try {
      const isElectronHost =
        typeof navigator !== 'undefined' && /Antigravity|Electron/i.test(navigator.userAgent || '');
      if (isElectronHost || typeof location === 'undefined') return false;
      const host = (location.hostname || '').toLowerCase();
      if (
        EXCLUDED_GOOGLE_HOSTS.has(host) &&
        !/^\/(antigravity|jetski)(\/|$)/i.test(location.pathname || '')
      ) {
        return true;
      }
    } catch (e) {}
    return false;
  }

  function isLikelyAntigravityHost() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    if (window.__AGY_THEMES_FORCE_ENABLE__ === true) return true;
    const isElectronHost =
      typeof navigator !== 'undefined' && /Antigravity|Electron/i.test(navigator.userAgent || '');
    if (isElectronHost) return true;
    try {
      const host = (typeof location !== 'undefined' && location.hostname ? location.hostname : '').toLowerCase();
      if (
        host === 'antigravity.google' ||
        host.endsWith('.antigravity.google') ||
        host.startsWith('antigravity.') ||
        host.includes('-antigravity.')
      ) {
        return true;
      }
      if (Boolean(window.__APP_CONFIG__ && window.__APP_CONFIG__.csrfToken)) return true;
      if (
        document.querySelector('.agy-shell') ||
        document.querySelector('.agy-sheet') ||
        document.querySelector('.agy-composer-footer') ||
        document.querySelector('button[data-testid="permissions-selector-trigger"]')
      ) {
        return true;
      }
    } catch (e) {}
    return false;
  }

  function makeEl(tag, attrs, text) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v !== undefined && v !== null) el.setAttribute(k, String(v));
      }
    }
    if (text !== undefined && text !== null && text !== '') {
      el.textContent = String(text);
    }
    return el;
  }

  function makeSvg(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v !== undefined && v !== null) el.setAttribute(k, String(v));
      }
    }
    return el;
  }

  let ribbonSvgUid = 0;

  function createGradientDef(id, x1, y1, x2, y2, startColor, endColor) {
    const grad = makeSvg('linearGradient', { id, x1, y1, x2, y2 });
    grad.appendChild(makeSvg('stop', { offset: '0%', 'stop-color': startColor }));
    grad.appendChild(makeSvg('stop', { offset: '100%', 'stop-color': endColor }));
    return grad;
  }

  // Finalized B3-0 (three-petal ribbon) x B3-5 (gradient palette) theme icon
  function createThemeRibbonSvg(size) {
    const s = size || 15;
    const uid = ++ribbonSvgUid;
    const g1Id = `agy-th-g1-${uid}`;
    const g2Id = `agy-th-g2-${uid}`;
    const g3Id = `agy-th-g3-${uid}`;

    const svg = makeSvg('svg', {
      width: s,
      height: s,
      viewBox: '0 0 20 20',
      fill: 'none',
      'aria-hidden': 'true'
    });
    svg.style.display = 'block';
    svg.style.flexShrink = '0';

    const defs = makeSvg('defs');
    defs.appendChild(createGradientDef(g1Id, '0%', '0%', '100%', '100%', '#38BDF8', '#A855F7'));
    defs.appendChild(createGradientDef(g2Id, '0%', '0%', '100%', '100%', '#F472B6', '#FBBF24'));
    defs.appendChild(createGradientDef(g3Id, '0%', '0%', '0%', '100%', '#2DD4BF', '#60A5FA'));
    svg.appendChild(defs);

    svg.appendChild(
      makeSvg('ellipse', {
        cx: '10',
        cy: '10',
        rx: '7',
        ry: '3.8',
        transform: 'rotate(-35 10 10)',
        stroke: `url(#${g1Id})`,
        'stroke-width': '1.6',
        fill: `url(#${g1Id})`,
        'fill-opacity': '0.16'
      })
    );
    svg.appendChild(
      makeSvg('ellipse', {
        cx: '10',
        cy: '10',
        rx: '7',
        ry: '3.8',
        transform: 'rotate(35 10 10)',
        stroke: `url(#${g2Id})`,
        'stroke-width': '1.6',
        fill: `url(#${g2Id})`,
        'fill-opacity': '0.16'
      })
    );
    svg.appendChild(
      makeSvg('ellipse', {
        cx: '10',
        cy: '10',
        rx: '3.8',
        ry: '7',
        stroke: `url(#${g3Id})`,
        'stroke-width': '1.45',
        fill: 'none'
      })
    );

    return svg;
  }

  function createSlidersSvg(size) {
    const s = size || 12;
    const svg = makeSvg('svg', {
      width: s,
      height: s,
      viewBox: '0 0 16 16',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.4',
      'stroke-linecap': 'round',
      'aria-hidden': 'true'
    });
    svg.style.display = 'block';
    svg.appendChild(makeSvg('path', { d: 'M2.5 4.5h11M2.5 8h11M2.5 11.5h11' }));
    svg.appendChild(makeSvg('circle', { cx: '6', cy: '4.5', r: '1.4', fill: 'currentColor' }));
    svg.appendChild(makeSvg('circle', { cx: '10.5', cy: '8', r: '1.4', fill: 'currentColor' }));
    svg.appendChild(makeSvg('circle', { cx: '5.5', cy: '11.5', r: '1.4', fill: 'currentColor' }));
    return svg;
  }

  function createCheckSvg(size) {
    const s = size || 12;
    const svg = makeSvg('svg', {
      width: s,
      height: s,
      viewBox: '0 0 16 16',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.8',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true'
    });
    svg.style.display = 'block';
    svg.appendChild(makeSvg('path', { d: 'M3.2 8.4 6.5 11.6 12.8 4.8' }));
    return svg;
  }

  function createChevronSvg(dir) {
    const svg = makeSvg('svg', {
      width: 14,
      height: 14,
      viewBox: '0 0 16 16',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.7',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true'
    });
    svg.style.display = 'block';
    svg.appendChild(makeSvg('path', { d: dir === 'left' ? 'M9.8 3.6 5.4 8l4.4 4.4' : 'M6.2 3.6 10.6 8l-4.4 4.4' }));
    return svg;
  }

  function sanitizeThemeId(rawId) {
    return String(rawId || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function normalizeThemeDefinition(raw, isBuiltin, sceneCore) {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Theme definition must be an object');
    }
    const id = sanitizeThemeId(raw.id);
    if (!id || id === 'off') {
      throw new Error(`Invalid theme id: "${raw.id}"`);
    }
    const light = Boolean(raw.light);
    const normHex = sceneCore.normalizeHex6;
    const sky = normHex(raw.sky, light ? '#d6e4ef' : '#0b1826');
    const floor = normHex(raw.floor, light ? '#eef4f9' : '#16283a');
    const accent = normHex(raw.accent, light ? '#3a6f96' : '#7cf2b4');
    const beam = normHex(raw.beam, accent);
    const chrome = normHex(raw.chrome, sky);
    const panel = normHex(raw.panel, light ? '#f6fafd' : '#0f1b28');
    const card = normHex(raw.card, light ? '#f0f6fb' : '#182838');
    const fg = normHex(raw.fg, light ? '#1f3242' : '#edf2f7');
    const muted = normHex(raw.muted, light ? '#526575' : '#a8bac8');
    const border = normHex(raw.border, light ? '#b5c8d8' : '#354b60');
    const ink = normHex(raw.ink, light ? '#ffffff' : accent);
    const glyph = normHex(raw.glyph, light ? '#5e7d94' : '#243648');

    const name = String(raw.name || id).trim() || id;
    const nameZh = String(raw.nameZh || raw.name_zh || name).trim() || name;
    const shortName = String(raw.shortName || raw.short_name || name.split(/\s+/)[0]).trim() || name;
    const shortNameZh =
      String(raw.shortNameZh || raw.short_name_zh || (nameZh.length <= 4 ? nameZh : nameZh.slice(0, 4))).trim() ||
      shortName;

    return {
      id,
      order: typeof raw.order === 'number' ? raw.order : 999,
      builtin: Boolean(isBuiltin),
      name,
      nameZh,
      shortName,
      shortNameZh,
      light,
      description: String(raw.description || '').trim(),
      descriptionZh: String(raw.descriptionZh || raw.description_zh || raw.description || '').trim(),
      sky,
      floor,
      beam,
      chrome,
      panel,
      card,
      fg,
      muted,
      border,
      accent,
      ink,
      glyph,
      pal: Array.isArray(raw.pal) ? raw.pal.slice() : null,
      inkA: typeof raw.inkA === 'number' ? raw.inkA : undefined,
      baseScene: typeof raw.baseScene === 'string' ? sanitizeThemeId(raw.baseScene) : '',
      createScene: typeof raw.createScene === 'function' ? raw.createScene : null,
      scene: raw.scene && typeof raw.scene === 'object' ? raw.scene : null
    };
  }

  function toPublicThemeMeta(t) {
    return {
      id: t.id,
      order: t.order,
      builtin: t.builtin,
      name: t.name,
      nameZh: t.nameZh,
      shortName: t.shortName,
      shortNameZh: t.shortNameZh,
      light: t.light,
      description: t.description,
      descriptionZh: t.descriptionZh,
      sky: t.sky,
      floor: t.floor,
      beam: t.beam,
      chrome: t.chrome,
      panel: t.panel,
      card: t.card,
      fg: t.fg,
      muted: t.muted,
      border: t.border,
      accent: t.accent,
      ink: t.ink,
      glyph: t.glyph
    };
  }

  function bootThemeCapsule(sceneCore, builtinThemes, bootOptions) {
    if (typeof window === 'undefined' || typeof document === 'undefined') return null;
    if (window.self !== window.top && !(bootOptions && bootOptions.allowIframe)) return null;
    if (isExcludedWebHost()) return null;
    if (window.__AGY_THEME_CAPSULE_ACTIVE__ && window.__AGY_THEMES_API__) {
      return window.__AGY_THEMES_API__;
    }

    const engine = sceneCore.createSceneEngine();
    const themes = [];
    const themeById = new Map();
    const builtinIdSet = new Set();

    const reducedMotion =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : { matches: false, addEventListener: null, removeEventListener: null };

    const isMac =
      typeof navigator !== 'undefined' &&
      (/(Mac|iPhone|iPad|iPod)/i.test(navigator.platform || '') || /Mac/i.test(navigator.userAgent || ''));

    const GLYPH_MODES = sceneCore.GLYPH_MODES || ['ascii', 'braille', 'blocks', 'katakana'];
    const SCALE_MODES = sceneCore.SCALE_MODES || ['fine', 'normal', 'chunky'];

    let defaultThemeId = 'off';
    let pendingExternalThemeId = '';
    let committedPrefs = {
      theme: 'off',
      intensity: 100,
      paused: Boolean(reducedMotion.matches),
      reactive: true,
      recolor: true,
      glyphs: 'ascii',
      scale: 'normal'
    };
    let draftPrefs = null; // non-null while floating preview strip is open
    let langOverride = 'auto';
    let lastKnownLang = 'zh';

    let alive = true;
    let activated = false;
    let suspended = false;
    let pickerOpen = false;
    let adjustOpen = false;
    let pickerBuilt = false;

    let shellEl = null;
    let sheetEl = null;
    let bgCanvas = null;
    let bgCtx = null;
    let styleEl = null;
    let btnStyleEl = null;
    let btnTooltipEl = null;
    let hoveredBtnTarget = null;
    let hostEl = null;
    let shadowRoot = null;
    let anchorComposerEl = null;

    let sceneWidth = 0;
    let sceneHeight = 0;
    let calmBox = null;

    let rafId = 0;
    let lastTickMs = 0;
    let animTime = STILL_FRAME_TIME;
    let layoutTimer = 0;
    let resizeRaf = 0;
    let stillBatchRaf = 0;
    let hoverRaf = 0;
    let hoverLastMs = 0;
    let hoveredCardId = null;
    const cardTimes = new Map();

    let agentsActiveCount = 0;
    let agentEnergy = 0;
    let agentPulse = 0;
    let unhookIpc = null;

    let domObserver = null;
    let resizeObserver = null;
    let needsModeSync = false;
    let originalChrome = null;
    let originalChromeCaptured = false;
    let saveQueue = Promise.resolve();

    const cleanups = [];
    const modeNodes = new Map();
    const changeListeners = new Set();

    const windowAPI =
      typeof electronNativeAPI !== 'undefined'
        ? electronNativeAPI
        : typeof window !== 'undefined'
          ? window.electronNative
          : null;

    function registerThemeInternal(rawDef, isBuiltin, opts) {
      const normalized = normalizeThemeDefinition(rawDef, isBuiltin, sceneCore);
      const allowOverrideBuiltin = Boolean(opts && opts.allowOverrideBuiltin);
      const silent = Boolean(opts && opts.silent);
      if (!isBuiltin && builtinIdSet.has(normalized.id) && !allowOverrideBuiltin) {
        throw new Error(`Cannot overwrite built-in theme "${normalized.id}"`);
      }

      if (normalized.createScene) {
        engine.registerScene(normalized.id, normalized.createScene, normalized);
      } else if (normalized.scene) {
        engine.registerScene(normalized.id, normalized.scene, normalized);
      } else {
        engine.registerScene(normalized.id, null, normalized);
      }

      const existingIdx = themes.findIndex((x) => x.id === normalized.id);
      if (existingIdx >= 0) {
        themes[existingIdx] = normalized;
      } else {
        themes.push(normalized);
      }
      themeById.set(normalized.id, normalized);
      if (isBuiltin) builtinIdSet.add(normalized.id);

      if (!silent) {
        // If user previously saved an external theme id that wasn't registered yet, restore it now.
        if (pendingExternalThemeId && pendingExternalThemeId === normalized.id) {
          pendingExternalThemeId = '';
          committedPrefs.theme = normalized.id;
          if (!pickerOpen && activated) {
            applyAll();
          }
        }
        if (pickerBuilt) {
          rebuildCards();
        }
        if (activated) {
          renderAllFooterCapsules();
        }
        emitChange('registerTheme');
      }
      return toPublicThemeMeta(normalized);
    }

    for (const def of builtinThemes || []) {
      registerThemeInternal(def, true, { silent: true });
    }

    defaultThemeId =
      typeof window.__AGY_THEMES_DEFAULT_THEME__ === 'string' &&
      (window.__AGY_THEMES_DEFAULT_THEME__ === 'off' || themeById.has(window.__AGY_THEMES_DEFAULT_THEME__))
        ? window.__AGY_THEMES_DEFAULT_THEME__
        : themes[0]
          ? themes[0].id
          : 'off';

    function sanitizePrefs(raw) {
      const p = raw && typeof raw === 'object' ? raw : {};
      let themeId = defaultThemeId;
      if (p.theme === 'off') {
        themeId = 'off';
      } else if (typeof p.theme === 'string' && p.theme.trim()) {
        const cleanId = sanitizeThemeId(p.theme);
        if (themeById.has(cleanId)) {
          themeId = cleanId;
        } else {
          pendingExternalThemeId = cleanId;
          themeId = defaultThemeId;
        }
      }
      return {
        theme: themeId,
        intensity: Number.isFinite(Number(p.intensity))
          ? Math.min(100, Math.max(15, Math.round(Number(p.intensity))))
          : 100,
        paused: typeof p.paused === 'boolean' ? p.paused : Boolean(reducedMotion.matches),
        reactive: p.reactive !== false,
        recolor: p.recolor !== false,
        glyphs: GLYPH_MODES.includes(p.glyphs) ? p.glyphs : 'ascii',
        scale: SCALE_MODES.includes(p.scale) ? p.scale : 'normal'
      };
    }

    committedPrefs = sanitizePrefs({});

    function addListener(target, type, fn, opts) {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener(type, fn, opts);
      cleanups.push(() => {
        try {
          target.removeEventListener(type, fn, opts);
        } catch (e) {}
      });
    }

    function effectivePrefs() {
      return draftPrefs || committedPrefs;
    }

    function activeThemeObj(p) {
      const target = p || effectivePrefs();
      if (!target || target.theme === 'off') return null;
      return themeById.get(target.theme) || themes[0] || null;
    }

    function prefsEqual(a, b) {
      if (!a || !b) return false;
      return (
        a.theme === b.theme &&
        a.intensity === b.intensity &&
        a.paused === b.paused &&
        a.reactive === b.reactive &&
        a.recolor === b.recolor &&
        a.glyphs === b.glyphs &&
        a.scale === b.scale
      );
    }

    function emitChange(reason) {
      if (changeListeners.size === 0) return;
      const snapshot = {
        reason: reason || 'update',
        prefs: Object.assign({}, committedPrefs),
        effective: Object.assign({}, effectivePrefs()),
        pickerOpen,
        theme: activeThemeObj() ? toPublicThemeMeta(activeThemeObj()) : null
      };
      for (const fn of changeListeners) {
        try {
          fn(snapshot);
        } catch (e) {}
      }
    }

    // --- Standalone client language detection (independent from other plugins) ---
    function sampleNativeUiText() {
      const parts = [];
      try {
        const permBtn = document.querySelector('button[data-testid="permissions-selector-trigger"]');
        if (permBtn && permBtn.textContent) parts.push(permBtn.textContent);

        const footers = document.querySelectorAll('.agy-composer-footer');
        for (let i = 0; i < footers.length && i < 2; i++) {
          const buttons = footers[i].querySelectorAll('button');
          for (let j = 0; j < buttons.length; j++) {
            const b = buttons[j];
            if (
              b.getAttribute('data-agy-theme-capsule') === '1' ||
              b.getAttribute('data-agy-context-capsule') === '1'
            ) {
              continue;
            }
            if (b.textContent) parts.push(b.textContent);
            const aria = b.getAttribute('aria-label');
            if (aria) parts.push(aria);
          }
        }

        const sidebar = document.querySelector('nav.bg-sidebar, [aria-label="Sidebar"]');
        if (sidebar && sidebar.textContent) parts.push(sidebar.textContent.slice(0, 240));

        const topBar = document.querySelector('.agy-shell > .shrink-0');
        if (topBar && topBar.textContent) parts.push(topBar.textContent.slice(0, 160));

        const composerInput = document.querySelector(
          '.surface-composer textarea, .surface-composer [contenteditable="true"], .surface-composer input'
        );
        if (composerInput) {
          const ph =
            composerInput.getAttribute('placeholder') ||
            composerInput.getAttribute('data-placeholder') ||
            composerInput.getAttribute('aria-label');
          if (ph) parts.push(ph);
        }
      } catch (e) {}
      return parts.join(' ').trim();
    }

    function getLang() {
      if (langOverride === 'zh' || langOverride === 'en') return langOverride;
      try {
        const nativeText = sampleNativeUiText();
        if (nativeText) {
          if (/[\u4e00-\u9fff]/.test(nativeText)) return 'zh';
          if (
            /\b(?:permissions|turbo|local|fast|planning|new chat|settings|history|ask anything|send|review|agent|workspace|files)\b/i.test(
              nativeText
            )
          ) {
            return 'en';
          }
        }
      } catch (e) {}
      try {
        const htmlLang = (document.documentElement && document.documentElement.lang) || '';
        if (/^zh/i.test(htmlLang)) return 'zh';
        if (/^en/i.test(htmlLang)) return 'en';
      } catch (e) {}
      try {
        const navLang = (typeof navigator !== 'undefined' && navigator.language) || '';
        return /^zh/i.test(navLang) ? 'zh' : 'en';
      } catch (e) {
        return 'en';
      }
    }

    function t(key) {
      const lang = getLang();
      return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
    }

    function themeDisplayName(themeObj, lang) {
      const l = lang || getLang();
      if (!themeObj) return I18N[l].originalName;
      return l === 'zh' ? themeObj.nameZh || themeObj.name : themeObj.name;
    }

    function themeButtonFixedLabel(lang) {
      const l = lang || getLang();
      return l === 'zh' ? I18N.zh.themeButtonOff : I18N.en.themeButtonOff;
    }

    // --- Persistence bridge (preload window.__AGY_THEME_BRIDGE__ -> localStorage fallback) ---
    function getBridge() {
      try {
        const b = window.__AGY_THEME_BRIDGE__;
        if (b && typeof b === 'object' && b.available !== false) return b;
      } catch (e) {}
      return null;
    }

    function parseMaybeJson(val) {
      if (!val) return null;
      if (typeof val === 'object') return val;
      if (typeof val === 'string') {
        try {
          return JSON.parse(val);
        } catch (e) {
          return null;
        }
      }
      return null;
    }

    function loadPersistedPrefsSyncOrAsync(onAsyncLoaded) {
      const bridge = getBridge();
      if (bridge) {
        try {
          const raw =
            typeof bridge.readPrefs === 'function'
              ? bridge.readPrefs()
              : typeof bridge.getPrefs === 'function'
                ? bridge.getPrefs()
                : typeof bridge.get === 'function'
                  ? bridge.get()
                  : null;
          if (raw && typeof raw.then === 'function') {
            raw
              .then((resolved) => {
                const parsed = parseMaybeJson(resolved);
                if (parsed && typeof onAsyncLoaded === 'function') {
                  onAsyncLoaded(sanitizePrefs(parsed));
                }
              })
              .catch(() => {});
          } else {
            const parsed = parseMaybeJson(raw);
            if (parsed) return sanitizePrefs(parsed);
          }
        } catch (e) {}
      }
      try {
        const rawLocal = localStorage.getItem(STORAGE_KEY);
        const parsed = parseMaybeJson(rawLocal);
        if (parsed) return sanitizePrefs(parsed);
      } catch (e) {}
      return sanitizePrefs({});
    }

    function persistPrefs(nextPrefs) {
      const payload = Object.assign({}, nextPrefs);
      const serialized = JSON.stringify(payload);
      saveQueue = saveQueue
        .catch(() => {})
        .then(async () => {
          let wroteBridge = false;
          const bridge = getBridge();
          if (bridge) {
            try {
              if (typeof bridge.writePrefs === 'function') {
                const res = await bridge.writePrefs(payload);
                wroteBridge = res !== false;
              } else if (typeof bridge.savePrefs === 'function') {
                const res = await bridge.savePrefs(payload);
                wroteBridge = res !== false;
              } else if (typeof bridge.save === 'function') {
                await bridge.save(serialized);
                wroteBridge = true;
              }
            } catch (e) {
              wroteBridge = false;
            }
          }
          try {
            localStorage.setItem(STORAGE_KEY, serialized);
          } catch (e) {
            if (!wroteBridge) throw e;
          }
        })
        .catch(() => {
          const st = shadowRoot && shadowRoot.querySelector('.sr-status');
          if (st) st.textContent = t('saveFailed');
        });
      return saveQueue;
    }

    // --- Agent activity reactivity ---
    function onAgentActiveCount(count) {
      const n = Number(count);
      if (!Number.isFinite(n) || n < 0) return;
      const prev = agentsActiveCount;
      agentsActiveCount = n;
      const p = effectivePrefs();
      if (n < prev && p.reactive && !p.paused && p.theme !== 'off') {
        agentPulse = 1;
      }
      scheduleAnimation();
    }

    function triggerAgentRipple() {
      const p = effectivePrefs();
      if (p.theme === 'off' || p.paused) return;
      agentPulse = 1;
      scheduleAnimation();
    }

    function hookAgentSignals() {
      // 1. CustomEvent bridge from preload (MAIN world safe)
      addListener(window, 'agy-theme:agent-active-count', (ev) => {
        const detail = ev && ev.detail;
        const count = typeof detail === 'number' ? detail : detail && detail.count;
        onAgentActiveCount(count);
      });

      // 2. Direct Electron preload ipcRenderer hook if ever executed in preload context
      try {
        const ipc = typeof electron_1 !== 'undefined' ? electron_1.ipcRenderer : null;
        if (ipc && typeof ipc.invoke === 'function') {
          const origInvoke = ipc.invoke;
          const wrapped = function (channel, ...args) {
            if (alive && !suspended && channel === 'agent:update-active-count') {
              try {
                onAgentActiveCount(args[0]);
              } catch (e) {}
            }
            return origInvoke.call(this, channel, ...args);
          };
          ipc.invoke = wrapped;
          if (ipc.invoke === wrapped) {
            unhookIpc = () => {
              if (ipc.invoke === wrapped) ipc.invoke = origInvoke;
            };
          }
        }
      } catch (e) {}
    }

    // --- Host light/dark detection & full-window CSS theming ---
    function hostIsLight() {
      if (shellEl && shellEl.closest && shellEl.closest('.light')) return true;
      const hasLight = Boolean(document.querySelector('#root .light') || document.documentElement.classList.contains('light'));
      const hasDark = Boolean(document.querySelector('#root .dark') || document.documentElement.classList.contains('dark'));
      if (hasLight && !hasDark) return true;
      if (hasDark && !hasLight) return false;
      try {
        const bg = getComputedStyle(shellEl || document.body).getPropertyValue('--background').trim();
        const hex = bg.match(/^#([0-9a-f]{3,8})$/i);
        if (hex) {
          let h = hex[1];
          if (h.length === 3) h = h.replace(/./g, (c) => c + c);
          if (h.length >= 6) {
            const r = parseInt(h.slice(0, 2), 16);
            const g = parseInt(h.slice(2, 4), 16);
            const b = parseInt(h.slice(4, 6), 16);
            return 0.299 * r + 0.587 * g + 0.114 * b > 128;
          }
        }
        const rgb = bg.match(/rgb\w*\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
        if (rgb) return 0.299 * Number(rgb[1]) + 0.587 * Number(rgb[2]) + 0.114 * Number(rgb[3]) > 128;
      } catch (e) {}
      return false;
    }

    function uiPaletteForHost(off, themeObj) {
      if (!off && themeObj) return themeObj;
      return hostIsLight()
        ? {
            panel: '#ffffff',
            card: '#f4f4f5',
            fg: '#18181b',
            muted: '#52525b',
            border: '#d4d4d8',
            accent: '#2563eb'
          }
        : {
            panel: '#18181b',
            card: '#27272a',
            fg: '#f4f4f5',
            muted: '#a1a1aa',
            border: '#3f3f46',
            accent: '#60a5fa'
          };
    }

    function sampleOriginalChrome() {
      const el = document.querySelector('.agy-shell');
      if (!el || originalChromeCaptured) return;
      try {
        const cs = getComputedStyle(el);
        const light = hostIsLight();
        originalChrome = {
          color: cs.getPropertyValue('--background').trim() || (light ? '#ffffff' : '#101010'),
          symbolColor: cs.getPropertyValue('--foreground').trim() || (light ? '#1f2328' : '#cccccc')
        };
        originalChromeCaptured = true;
      } catch (e) {}
    }

    function setHostMode(themeObj, off) {
      for (const el of modeNodes.keys()) {
        if (!el.isConnected) modeNodes.delete(el);
      }
      needsModeSync = false;
      const modeNames = ['dark', 'light', 'dark-theme', 'light-theme', 'theme-dark', 'theme-light'];
      if (off || !themeObj) {
        for (const [el, prev] of modeNodes) {
          if (el.isConnected) {
            el.classList.remove(...modeNames);
            if (prev.length) el.classList.add(...prev);
          }
        }
        modeNodes.clear();
        return;
      }
      const nodes = [document.body, ...document.querySelectorAll('#root .dark, #root .light')];
      for (const el of nodes) {
        if (!el) continue;
        if (!modeNodes.has(el)) {
          modeNodes.set(el, modeNames.filter((c) => el.classList.contains(c)));
        }
        el.classList.remove(...modeNames);
        el.classList.add(themeObj.light ? 'light' : 'dark');
        if (el === document.body) {
          el.classList.add(
            themeObj.light ? 'light-theme' : 'dark-theme',
            themeObj.light ? 'theme-light' : 'theme-dark'
          );
        }
      }
    }

    function applyAppearanceCss(themeObj, p) {
      if (!styleEl && document.head) {
        styleEl = makeEl('style', { id: 'agy-theme-capsule-style' });
        document.head.appendChild(styleEl);
      }
      if (!styleEl) return;
      const off = !themeObj || p.theme === 'off';
      const fullRecolor = !off && p.recolor;
      setHostMode(themeObj, !fullRecolor);

      // Protect context capsule (Morandi bar + tooltip), theme button + custom tooltip, right side panel text, editors, PDF & artifacts
      const viewerAndCapsuleReset = `
        body[data-agy-themes-active] .surface-composer,
        body[data-agy-themes-active] [data-agy-context-capsule="1"],
        body[data-agy-themes-active] [data-agy-context-capsule="1"] *,
        body[data-agy-themes-active] [data-agy-theme-capsule="1"],
        body[data-agy-themes-active] [data-agy-theme-capsule="1"] *,
        body[data-agy-themes-active] #__agy_ctx_capsule_tooltip__,
        body[data-agy-themes-active] #__agy_ctx_capsule_tooltip__ *,
        body[data-agy-themes-active] #__agy_theme_btn_tooltip__,
        body[data-agy-themes-active] #__agy_theme_btn_tooltip__ *,
        body[data-agy-themes-active] [data-side-panel-focus-scope="true"],
        body[data-agy-themes-active] [data-side-panel-focus-scope="true"] *,
        body[data-agy-themes-active] [data-side-panel-body],
        body[data-agy-themes-active] [data-side-panel-body] *,
        body[data-agy-themes-active] iframe,
        body[data-agy-themes-active] embed,
        body[data-agy-themes-active] object,
        body[data-agy-themes-active] .pdfViewer,
        body[data-agy-themes-active] .textLayer,
        body[data-agy-themes-active] [class*="pdf" i],
        body[data-agy-themes-active] [class*="pdf" i] *,
        body[data-agy-themes-active] .monaco-editor,
        body[data-agy-themes-active] .monaco-editor *,
        body[data-agy-themes-active] [class*="artifact" i],
        body[data-agy-themes-active] [class*="artifact" i] *,
        body[data-agy-themes-active] .markdown-body,
        body[data-agy-themes-active] .prose { text-shadow: none !important; }
        body[data-agy-themes-active] iframe,
        body[data-agy-themes-active] embed,
        body[data-agy-themes-active] object,
        body[data-agy-themes-active] .pdfViewer,
        body[data-agy-themes-active] [class*="pdf" i] { isolation: isolate; color: initial; }
        body[data-agy-themes-active] [class*="artifact" i] { isolation: isolate; }
        body[data-agy-themes-active] [data-agy-context-capsule="1"] { background-color: transparent; }
        body[data-agy-themes-active] [data-agy-context-capsule="1"]:hover { background-color: var(--secondary, color-mix(in srgb, currentColor 10%, transparent)); }
      `;

      // Shared rules for top-right side-panel toggle cluster + symmetric single-layer frosted glass for Overview panel & Right side panel
      const sideBorderTint = !off && themeObj ? (themeObj.light ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)') : 'rgba(255,255,255,0.08)';
      const overviewBaseColor = !off && themeObj ? (themeObj.light ? themeObj.panel : themeObj.chrome) : '#18181b';
      const overviewOpacity = !off && themeObj ? (themeObj.light ? '62%' : '38%') : '38%';
      const rightPanelBaseColor = !off && themeObj ? (themeObj.light ? themeObj.panel : themeObj.chrome) : '#18181b';
      const rightPanelOpacity = !off && themeObj ? (themeObj.light ? '56%' : '34%') : '34%';
      const overviewShadow = !off && themeObj && themeObj.light ? '0 12px 32px rgba(15,23,42,0.12)' : '0 12px 32px rgba(0,0,0,0.32)';
      const topRightClusterCss = !off && themeObj ? `
        body[data-agy-themes-active] .agy-shell .agy-inset-shell,body[data-agy-themes-active] .agy-inset-shell{--shell-canvas:transparent!important;background:transparent!important;background-color:transparent!important}
        body[data-agy-themes-active] .agy-inset-shell [class*="bg-[var(--shell-canvas)]"],body[data-agy-themes-active] .agy-inset-shell :has(> [data-testid="toggle-aux-sidebar"]),body[data-agy-themes-active] .agy-shell :has(> [data-testid="toggle-aux-sidebar"]),body[data-agy-themes-active] [data-testid="window-controls-reserve"],body[data-agy-themes-active] [data-testid="right-cluster-fade"]{background:transparent!important;background-color:transparent!important;background-image:none!important}
        body[data-agy-themes-active] [data-testid="toggle-aux-sidebar"],body[data-agy-themes-active] [data-testid="toggle-maximize-pane"]{border-radius:9999px!important;background-color:transparent!important;transition:background-color .15s ease,color .15s ease}
        body[data-agy-themes-active] [data-testid="toggle-aux-sidebar"]:hover,body[data-agy-themes-active] [data-testid="toggle-aux-sidebar"][aria-expanded="true"],body[data-agy-themes-active] [data-testid="toggle-maximize-pane"]:hover{background-color:color-mix(in srgb,${themeObj.fg} 14%,transparent)!important}
        body[data-agy-themes-active] .animate-overview-panel:not(.bg-transparent),body[data-agy-themes-active] [data-popover-popup]:has([data-testid="battle-overview-dropdown"]),body[data-agy-themes-active] [data-popover-popup]:has([data-testid="overview-panel"]),body[data-agy-themes-active] .animate-overview-panel.bg-transparent [data-testid="overview-panel-overview-card"],body[data-agy-themes-active] .animate-overview-panel.bg-transparent [data-testid="overview-panel-host-header"],body[data-agy-themes-active] .animate-overview-panel.bg-transparent [data-testid="overview-panel"] section.bg-card{background-color:color-mix(in srgb,${overviewBaseColor} ${overviewOpacity},transparent)!important;backdrop-filter:blur(16px) saturate(1.15)!important;-webkit-backdrop-filter:blur(16px) saturate(1.15)!important;border:1px solid color-mix(in srgb,${themeObj.border} 36%,${sideBorderTint})!important;box-shadow:${overviewShadow}!important;color:${themeObj.fg};text-shadow:none!important}
        body[data-agy-themes-active] .animate-overview-panel.bg-transparent{background:transparent!important;background-color:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
        body[data-agy-themes-active] .animate-overview-panel:not(.bg-transparent) [data-testid="overview-panel"],body[data-agy-themes-active] [data-popover-popup] [data-testid="battle-overview-dropdown"],body[data-agy-themes-active] [data-popover-popup] [data-testid="overview-panel"],body[data-agy-themes-active] [data-popover-popup] [data-testid="overview-panel-overview-card"],body[data-agy-themes-active] [data-popover-popup] [data-testid="overview-panel-host-header"]{background:transparent!important;background-color:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;text-shadow:none!important}
        body[data-agy-themes-active] .animate-overview-panel *,body[data-agy-themes-active] [data-testid="battle-overview-dropdown"] *,body[data-agy-themes-active] [data-testid="overview-panel"] *{text-shadow:none!important}
        body[data-agy-themes-active] [data-side-panel-focus-scope="true"]:has(> [data-side-panel-body]){background-color:color-mix(in srgb,${rightPanelBaseColor} ${rightPanelOpacity},transparent)!important;backdrop-filter:blur(12px) saturate(1.12)!important;-webkit-backdrop-filter:blur(12px) saturate(1.12)!important;border-left:1px solid color-mix(in srgb,${themeObj.border} 30%,${sideBorderTint})!important;color:${themeObj.fg}}
        body[data-agy-themes-active] [data-side-panel-strip],body[data-agy-themes-active] .agy-inset-shell [data-side-panel-body],body[data-agy-themes-active] .agy-sheet [data-side-panel-body],body[data-agy-themes-active] [data-side-panel-body] [data-side-panel-focus-scope="true"],body[data-agy-themes-active] .agy-shell [data-side-panel-body] [data-side-panel-focus-scope="true"]{background:transparent!important;background-color:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;border-left:0!important}
        body[data-agy-themes-active] [data-side-panel-strip]{border-bottom:1px solid color-mix(in srgb,${themeObj.border} 26%,transparent)!important}
        body[data-agy-themes-active] [data-testid="side-question-tab-conversation"] > .pointer-events-none,body[data-agy-themes-active] [data-testid="side-question-tab-conversation"] [class*="bottom-0"][class*="pointer-events-none"]{background:transparent!important;background-color:transparent!important;background-image:none!important}
        body[data-agy-themes-active] [data-side-panel-body] .bg-background:not(.surface-composer):not(.surface-composer-card):not(.agy-user-bubble):not(.monaco-editor):not([class*="artifact" i]):not(pre):not(code){background-color:transparent!important}
        body[data-agy-themes-active] [data-side-panel-open="false"] [data-side-panel-focus-scope="true"]{border-left-color:transparent!important}
      ` : '';

      if (off) {
        delete document.body.dataset.agyThemesActive;
        delete document.body.dataset.agyThemesMode;
        styleEl.textContent = '';
        if (hostEl) hostEl.style.colorScheme = hostIsLight() ? 'light' : 'dark';
      } else if (!fullRecolor) {
        document.body.dataset.agyThemesActive = themeObj.id;
        delete document.body.dataset.agyThemesMode;
        if (hostEl) hostEl.style.colorScheme = themeObj.light ? 'light' : 'dark';
        const shadowBg = themeObj.light ? themeObj.floor : themeObj.sky;
        styleEl.textContent = `
          body[data-agy-themes-active] .agy-shell{position:relative!important;isolation:isolate!important;background:transparent!important;--max-conversation-width:min(60rem,50vw)!important}
          @media(max-width:900px){body[data-agy-themes-active] .agy-shell{--max-conversation-width:100%!important}}
          ${topRightClusterCss}
          body[data-agy-themes-active] .agy-sheet{isolation:isolate;background:transparent!important;background-color:transparent!important;color:${themeObj.fg};text-shadow:0 0 2px ${shadowBg},0 0 6px ${shadowBg},0 0 12px ${shadowBg}}
          body[data-agy-themes-active] .bg-sidebar{background:transparent!important;background-color:transparent!important}
          body[data-agy-themes-active] .agy-inset-shell > div:first-child > div:first-child,body[data-agy-themes-active] [aria-label="Sidebar"],body[data-agy-themes-active] nav.bg-sidebar{background-color:color-mix(in srgb,${themeObj.chrome} 30%,transparent)!important;backdrop-filter:blur(10px)!important;-webkit-backdrop-filter:blur(10px)!important;border-right:1px solid color-mix(in srgb,${themeObj.border} 30%,rgba(255,255,255,0.08))!important}
          body[data-agy-themes-active] .agy-shell > .shrink-0{position:relative!important;z-index:30!important;background-color:color-mix(in srgb,${themeObj.chrome} 30%,transparent)!important;backdrop-filter:blur(10px)!important;-webkit-backdrop-filter:blur(10px)!important;border-bottom:0!important}
          body[data-agy-themes-active] .agy-user-bubble{color:var(--foreground);text-shadow:none}
          body[data-agy-themes-active] .agy-sidebar-row{--row-bg:transparent!important}
          body[data-agy-themes-active] .agy-sidebar-row:hover:not(.bg-sidebar-secondary){background-color:color-mix(in srgb,${themeObj.fg} 7%,transparent)!important}
          body[data-agy-themes-active] .agy-sidebar-row.bg-sidebar-secondary,body[data-agy-themes-active] .agy-sidebar-row[data-active="true"]{background-color:color-mix(in srgb,${themeObj.accent} 20%,${themeObj.panel})!important;backdrop-filter:blur(16px)!important;-webkit-backdrop-filter:blur(16px)!important;border:1px solid color-mix(in srgb,${themeObj.accent} 35%,transparent)!important;box-shadow:0 2px 10px rgba(0,0,0,0.2)!important}
          body[data-agy-themes-active] :is(.agy-sidebar-row,[data-testid="conversation-row-history"]) .agy-row-actions::before{display:none!important;background:transparent!important}
          body[data-agy-themes-active] :is(.agy-sidebar-row,[data-testid="conversation-row-history"]) .agy-row-actions{background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;right:6px!important;gap:2px!important}
          body[data-agy-themes-active] .agy-row-actions button{border-radius:6px!important;background:transparent!important;transition:background .12s ease,color .12s ease}
          body[data-agy-themes-active] .agy-row-actions button:hover{background:color-mix(in srgb,${themeObj.fg} 14%,transparent)!important;color:${themeObj.fg}!important}
          body[data-agy-themes-active] .surface-opaque,body[data-agy-themes-active] .border-menu-border,body[data-agy-themes-active] [role="menu"],body[data-agy-themes-active] [data-radix-menu-content]{background-color:color-mix(in srgb,${themeObj.panel} 88%,transparent)!important;backdrop-filter:blur(24px)!important;-webkit-backdrop-filter:blur(24px)!important;border:1px solid color-mix(in srgb,${themeObj.border} 45%,transparent)!important;box-shadow:0 12px 36px rgba(0,0,0,0.45)!important;border-radius:8px!important}
          body[data-agy-themes-active] .agy-sheet [class*="pt-[30vh]"]{padding-top:0!important;justify-content:flex-end!important;padding-bottom:24px!important}
          body[data-agy-themes-active] .surface-composer{background:color-mix(in srgb,${themeObj.border} 35%,transparent)!important;border:1px solid color-mix(in srgb,${themeObj.border} 50%,transparent)!important;box-shadow:0 10px 32px rgba(0,0,0,0.25),0 0 0 1px color-mix(in srgb,${themeObj.accent} 20%,transparent)!important;backdrop-filter:blur(16px)!important;-webkit-backdrop-filter:blur(16px)!important;color:var(--foreground);text-shadow:none}
          body[data-agy-themes-active] .surface-composer-card{background:color-mix(in srgb,${themeObj.card} 85%,transparent)!important;box-shadow:none!important}
          body[data-agy-themes-active] .md-sticky-message-bleed,body[data-agy-themes-active] .md-sticky-message-bleed::before,body[data-agy-themes-active] .md-sticky-message-bleed::after{background:transparent!important}
          body[data-agy-themes-active] .agy-sheet [class*=bottom-0][class*=pointer-events-none]{background-image:none!important}
          body[data-agy-themes-active] .agy-sheet[data-sheet-inset] [data-main-content-body]{background-color:transparent!important}
          ${viewerAndCapsuleReset}
        `;
      } else {
        document.body.dataset.agyThemesActive = themeObj.id;
        document.body.dataset.agyThemesMode = themeObj.light ? 'light' : 'dark';
        if (hostEl) hostEl.style.colorScheme = themeObj.light ? 'light' : 'dark';
        const shadowBg = themeObj.light ? themeObj.floor : themeObj.sky;
        const tokens = {
          secondary: `color-mix(in srgb,${themeObj.accent} ${themeObj.light ? '18' : '22'}%,${themeObj.panel})`,
          shell: themeObj.chrome,
          background: themeObj.chrome,
          foreground: themeObj.fg,
          'secondary-foreground': themeObj.muted,
          'muted-foreground': themeObj.muted,
          muted: themeObj.card,
          card: themeObj.card,
          'card-border': themeObj.border,
          border: themeObj.border,
          sidebar: themeObj.chrome,
          'sidebar-muted': themeObj.card,
          'sidebar-secondary': themeObj.panel,
          primary: themeObj.accent,
          'primary-foreground': themeObj.fg,
          'cta-foreground': themeObj.light ? '#ffffff' : themeObj.sky,
          popover: themeObj.panel,
          'popover-foreground': themeObj.fg,
          accent: themeObj.card,
          'accent-foreground': themeObj.fg,
          input: themeObj.border,
          ring: themeObj.accent
        };
        const declarations = Object.entries(tokens)
          .flatMap(([k, v]) => [`--${k}:${v}!important`, `--color-${k}:${v}!important`])
          .join(';');
        const editorTokens =
          `--editor-code-block-background:${themeObj.panel}!important;` +
          `--code-foreground:${themeObj.light ? '#875632' : '#e7c59e'}!important;` +
          `--editor-selection-background:${themeObj.light ? '#538da52e' : '#9fbae133'}!important;` +
          `--color-selection-background:${themeObj.light ? '#538da52e' : '#9fbae133'}!important;` +
          `--glass-border:${themeObj.border}!important;` +
          `--glass:color-mix(in srgb,${themeObj.light ? themeObj.panel : themeObj.card} 82%,transparent)!important;` +
          `--glass-highlight:${themeObj.light ? 'rgb(255 255 255 / .7)' : 'rgb(255 255 255 / .06)'}!important;` +
          `--focus-ring-color:${themeObj.accent}!important;` +
          `--editor-line-number-foreground:${themeObj.muted}!important;` +
          `--color-editorLineNumber-foreground:${themeObj.muted}!important;`;
        styleEl.textContent = `
          body[data-agy-themes-active],body[data-agy-themes-active] #root .dark,body[data-agy-themes-active] #root .light,body[data-agy-themes-active] .agy-shell{${declarations};${editorTokens}color-scheme:${themeObj.light ? 'light' : 'dark'};color:${themeObj.fg}}
          body[data-agy-themes-active] .agy-shell{position:relative!important;isolation:isolate!important;background:transparent!important;--max-conversation-width:min(60rem,50vw)!important}
          @media(max-width:900px){body[data-agy-themes-active] .agy-shell{--max-conversation-width:100%!important}}
          ${topRightClusterCss}
          body[data-agy-themes-active] .agy-sheet{isolation:isolate;background:transparent!important;background-color:transparent!important;text-shadow:0 0 2px ${shadowBg},0 0 6px ${shadowBg},0 0 12px ${shadowBg}}
          body[data-agy-themes-active] .bg-sidebar{background:transparent!important;background-color:transparent!important}
          body[data-agy-themes-active] .agy-inset-shell > div:first-child > div:first-child,body[data-agy-themes-active] [aria-label="Sidebar"],body[data-agy-themes-active] nav.bg-sidebar{background-color:color-mix(in srgb,${themeObj.chrome} 30%,transparent)!important;backdrop-filter:blur(10px)!important;-webkit-backdrop-filter:blur(10px)!important;border-right:1px solid color-mix(in srgb,${themeObj.border} 30%,rgba(255,255,255,0.08))!important}
          body[data-agy-themes-active] .agy-shell > .shrink-0{position:relative!important;z-index:30!important;background-color:color-mix(in srgb,${themeObj.chrome} 30%,transparent)!important;backdrop-filter:blur(10px)!important;-webkit-backdrop-filter:blur(10px)!important;border-bottom:0!important}
          body[data-agy-themes-active] .agy-sidebar-row{--row-bg:transparent!important}
          body[data-agy-themes-active] .agy-sidebar-row:hover:not(.bg-sidebar-secondary){background-color:color-mix(in srgb,${themeObj.fg} 7%,transparent)!important}
          body[data-agy-themes-active] .agy-sidebar-row.bg-sidebar-secondary,body[data-agy-themes-active] .agy-sidebar-row[data-active="true"]{background-color:color-mix(in srgb,${themeObj.accent} 20%,${themeObj.panel})!important;backdrop-filter:blur(16px)!important;-webkit-backdrop-filter:blur(16px)!important;border:1px solid color-mix(in srgb,${themeObj.accent} 35%,transparent)!important;box-shadow:0 2px 10px rgba(0,0,0,0.2)!important}
          body[data-agy-themes-active] :is(.agy-sidebar-row,[data-testid="conversation-row-history"]) .agy-row-actions::before{display:none!important;background:transparent!important}
          body[data-agy-themes-active] :is(.agy-sidebar-row,[data-testid="conversation-row-history"]) .agy-row-actions{background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;right:6px!important;gap:2px!important}
          body[data-agy-themes-active] .agy-row-actions button{border-radius:6px!important;background:transparent!important;transition:background .12s ease,color .12s ease}
          body[data-agy-themes-active] .agy-row-actions button:hover{background:color-mix(in srgb,${themeObj.fg} 14%,transparent)!important;color:${themeObj.fg}!important}
          body[data-agy-themes-active] .surface-opaque,body[data-agy-themes-active] .border-menu-border,body[data-agy-themes-active] [role="menu"],body[data-agy-themes-active] [data-radix-menu-content]{background-color:color-mix(in srgb,${themeObj.panel} 88%,transparent)!important;backdrop-filter:blur(24px)!important;-webkit-backdrop-filter:blur(24px)!important;border:1px solid color-mix(in srgb,${themeObj.border} 45%,transparent)!important;box-shadow:0 12px 36px rgba(0,0,0,0.45)!important;border-radius:8px!important}
          body[data-agy-themes-active] .agy-sheet [class*="pt-[30vh]"]{padding-top:0!important;justify-content:flex-end!important;padding-bottom:24px!important}
          body[data-agy-themes-active] .agy-user-bubble{color:var(--foreground);text-shadow:none}
          body[data-agy-themes-active] .md-sticky-message-bleed,body[data-agy-themes-active] .md-sticky-message-bleed::before,body[data-agy-themes-active] .md-sticky-message-bleed::after{background:transparent!important}
          body[data-agy-themes-active] .agy-sheet [class*=bottom-0][class*=pointer-events-none]{background-image:none!important}
          body[data-agy-themes-active] .agy-sheet[data-sheet-inset] [data-main-content-body]{background-color:transparent!important}
          body[data-agy-themes-active] .surface-composer{background:color-mix(in srgb,${themeObj.border} 35%,transparent)!important;border:1px solid color-mix(in srgb,${themeObj.border} 50%,transparent)!important;box-shadow:0 10px 32px rgba(0,0,0,0.25),0 0 0 1px color-mix(in srgb,${themeObj.accent} 20%,transparent)!important;backdrop-filter:blur(16px)!important;-webkit-backdrop-filter:blur(16px)!important}
          body[data-agy-themes-active] .surface-composer-card{background:color-mix(in srgb,${themeObj.card} 85%,transparent)!important;box-shadow:none!important}
          body[data-agy-themes-active] ::selection{background:${themeObj.light ? '#72b5d34d' : '#a4bbe645'}}
          body[data-agy-themes-active] ::-webkit-scrollbar-thumb{background:color-mix(in srgb,${themeObj.muted} 45%,transparent);border-radius:8px}
          body[data-agy-themes-active] input,body[data-agy-themes-active] textarea,body[data-agy-themes-active] [contenteditable=true]{caret-color:${themeObj.fg}}
          body[data-agy-themes-mode="light"] pre,body[data-agy-themes-mode="light"] code{--syntax-string:#477148;--syntax-keyword:#795498;--syntax-comment:#627b72}
          ${viewerAndCapsuleReset}
        `;
      }

      const ui = uiPaletteForHost(off, themeObj);
      if (hostEl) {
        for (const k of ['panel', 'card', 'fg', 'muted', 'border', 'accent']) {
          hostEl.style.setProperty('--at-' + k, ui[k]);
        }
        hostEl.style.setProperty(
          '--at-cta-fg',
          !off && themeObj ? (themeObj.light ? '#ffffff' : themeObj.sky) : '#ffffff'
        );
      }

      const chromeColors = !off && themeObj ? { color: '#00000000', symbolColor: themeObj.fg } : originalChrome;
      if (chromeColors && windowAPI && typeof windowAPI.setTitleBarOverlay === 'function') {
        try {
          Promise.resolve(windowAPI.setTitleBarOverlay(chromeColors)).catch(() => {});
        } catch (e) {}
      }
    }

    // --- Native frameless bottom theme trigger button (standalone, inherits host font) ---
    function ensureButtonStyle() {
      if (btnStyleEl && btnStyleEl.isConnected) return;
      if (!document.head) return;
      btnStyleEl = document.getElementById('agy-theme-btn-style') || makeEl('style', { id: 'agy-theme-btn-style' });
      btnStyleEl.textContent = `
        @keyframes agy-theme-ribbon-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        [data-agy-theme-capsule="1"] {
          border: 0;
          background-color: transparent;
          font-family: inherit;
        }
        [data-agy-theme-capsule="1"]:hover,
        [data-agy-theme-capsule="1"][aria-expanded="true"] {
          background-color: var(--secondary, color-mix(in srgb, currentColor 10%, transparent));
        }
        [data-agy-theme-capsule="1"] .agy-theme-icon {
          display: block;
          flex-shrink: 0;
          transform-origin: center;
          will-change: transform;
        }
        [data-agy-theme-capsule="1"]:hover .agy-theme-icon,
        [data-agy-theme-capsule="1"][aria-expanded="true"] .agy-theme-icon {
          animation: agy-theme-ribbon-spin 4.2s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          [data-agy-theme-capsule="1"]:hover .agy-theme-icon,
          [data-agy-theme-capsule="1"][aria-expanded="true"] .agy-theme-icon {
            animation: none !important;
          }
        }
      `;
      if (!btnStyleEl.parentNode) {
        document.head.appendChild(btnStyleEl);
      }
    }

    function buildFooterCapsuleDom(btn) {
      const icon = createThemeRibbonSvg(15);
      icon.classList.add('agy-theme-icon');

      const label = makeEl('span', { class: 'agy-theme-label' });
      label.style.cssText = 'line-height:1;font-family:inherit;';

      btn.appendChild(icon);
      btn.appendChild(label);
    }

    // --- Custom popover-style hover tooltip (matches Antigravity native & Pulse capsule tooltip) ---
    function ensureBtnTooltipEl() {
      if (btnTooltipEl && btnTooltipEl.isConnected) return btnTooltipEl;
      btnTooltipEl = makeEl('div', {
        id: '__agy_theme_btn_tooltip__',
        role: 'tooltip',
        translate: 'no'
      });
      btnTooltipEl.className = 'notranslate bg-popover text-popover-foreground border border-border rounded-md shadow-md';
      btnTooltipEl.style.cssText = [
        'position: fixed',
        'z-index: 999999',
        'pointer-events: none',
        'opacity: 0',
        'transition: opacity 0.12s ease',
        'padding: 6px 10px',
        'border-radius: 6px',
        'font-family: inherit',
        'font-size: 12px',
        'font-weight: 400',
        'line-height: 1.4',
        'white-space: nowrap'
      ].join(';');
      if (document.body) {
        document.body.appendChild(btnTooltipEl);
      }
      return btnTooltipEl;
    }

    function tooltipThemeName(themeObj, lang) {
      const l = lang || getLang();
      if (!themeObj) return I18N[l].tooltipOff;
      return l === 'zh' ? themeObj.nameZh || themeObj.name : themeObj.name;
    }

    function showBtnTooltip(btn) {
      if (!btn || !btn.isConnected || pickerOpen) {
        hideBtnTooltip();
        return;
      }
      hoveredBtnTarget = btn;
      const el = ensureBtnTooltipEl();
      const p = effectivePrefs();
      const themeObj = activeThemeObj(p);
      const lang = getLang();
      const light = themeObj && p.recolor ? Boolean(themeObj.light) : hostIsLight();

      const bgColor = light ? '#FFFFFF' : '#18181B';
      const fgColor = light ? '#18181B' : '#E4E4E7';
      const mutedColor = light ? '#71717A' : '#A1A1AA';
      const borderColor = light ? '#E4E4E7' : '#27272A';

      el.style.backgroundColor = bgColor;
      el.style.color = fgColor;
      el.style.border = `1px solid ${borderColor}`;
      el.style.boxShadow = light
        ? '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)'
        : '0 4px 6px -1px rgba(0, 0, 0, 0.28), 0 2px 4px -2px rgba(0, 0, 0, 0.18)';

      const prefixSpan = makeEl('span', null, I18N[lang].tooltipPrefix);
      prefixSpan.style.cssText = `color:${mutedColor};font-weight:400;`;
      const nameSpan = makeEl('span', null, tooltipThemeName(themeObj, lang));
      nameSpan.style.cssText = `color:${fgColor};font-weight:500;`;

      while (el.firstChild) el.removeChild(el.firstChild);
      el.appendChild(prefixSpan);
      el.appendChild(nameSpan);

      const rect = btn.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const vw = window.innerWidth || 1280;
      let left = rect.left + rect.width / 2 - elRect.width / 2;
      left = Math.max(8, Math.min(vw - elRect.width - 8, left));
      let top = rect.top - elRect.height - 8;
      if (top < 8) top = rect.bottom + 8;

      el.style.left = Math.round(left) + 'px';
      el.style.top = Math.round(top) + 'px';
      el.style.opacity = '1';
    }

    function hideBtnTooltip() {
      hoveredBtnTarget = null;
      if (btnTooltipEl) {
        btnTooltipEl.style.opacity = '0';
      }
    }

    function updateFooterCapsuleVisual(btn) {
      const p = effectivePrefs();
      const themeObj = activeThemeObj(p);
      const lang = getLang();

      btn.setAttribute('aria-expanded', String(pickerOpen));
      btn.removeAttribute('title');
      btn.setAttribute('aria-label', `${I18N[lang].tooltipPrefix}${tooltipThemeName(themeObj, lang)}`);

      const label = btn.querySelector('.agy-theme-label');
      const nextText = themeButtonFixedLabel(lang);
      if (label && label.textContent !== nextText) {
        label.textContent = nextText;
      }

      if (hoveredBtnTarget === btn) {
        if (pickerOpen) hideBtnTooltip();
        else showBtnTooltip(btn);
      }
    }

    function renderFooterCapsule(footerEl) {
      if (!footerEl || !footerEl.isConnected) return;
      ensureButtonStyle();
      let btn = footerEl.querySelector('[data-agy-theme-capsule="1"]');
      const ctxBtn = footerEl.querySelector('[data-agy-context-capsule="1"]');
      const permBtn = footerEl.querySelector('button[data-testid="permissions-selector-trigger"]');
      const anchorBefore = ctxBtn || permBtn;

      if (!btn) {
        btn = makeEl('button', {
          type: 'button',
          'data-agy-theme-capsule': '1',
          translate: 'no',
          'aria-haspopup': 'dialog',
          'aria-expanded': 'false'
        });
        btn.className =
          'notranslate flex cursor-pointer items-center h-7 gap-1.5 rounded-full px-2 text-xs text-secondary-foreground select-none outline-none hover:bg-secondary transition-colors shrink-0 whitespace-nowrap';
        buildFooterCapsuleDom(btn);

        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          hideBtnTooltip();
          const composer = btn.closest('.surface-composer') || footerEl.closest('.surface-composer') || footerEl;
          togglePicker(composer);
        });
        btn.addEventListener('mouseenter', () => {
          showBtnTooltip(btn);
        });
        btn.addEventListener('mouseleave', () => {
          if (hoveredBtnTarget === btn) hideBtnTooltip();
        });
        btn.addEventListener('blur', () => {
          if (hoveredBtnTarget === btn) hideBtnTooltip();
        });

        if (anchorBefore && anchorBefore.parentNode) {
          anchorBefore.parentNode.insertBefore(btn, anchorBefore);
        } else {
          const rightBox = footerEl.querySelector('.shrink-0.flex.items-center');
          if (rightBox) {
            rightBox.insertBefore(btn, rightBox.firstChild);
          } else {
            footerEl.appendChild(btn);
          }
        }
      } else if (anchorBefore && anchorBefore.parentNode) {
        // Place naturally side-by-side before existing right-hand footer triggers without wrapping them together
        const parent = anchorBefore.parentNode;
        if (btn.parentNode !== parent) {
          parent.insertBefore(btn, anchorBefore);
        } else if (ctxBtn && btn.compareDocumentPosition(ctxBtn) & Node.DOCUMENT_POSITION_PRECEDING) {
          parent.insertBefore(btn, ctxBtn);
        } else if (!ctxBtn && permBtn && btn.compareDocumentPosition(permBtn) & Node.DOCUMENT_POSITION_PRECEDING) {
          parent.insertBefore(btn, permBtn);
        }
      }

      updateFooterCapsuleVisual(btn);
    }

    function renderAllFooterCapsules() {
      const footers = document.querySelectorAll('.agy-composer-footer');
      for (let i = 0; i < footers.length; i++) {
        renderFooterCapsule(footers[i]);
      }
    }

    // --- Original (Off) 16:9 thumbnail illustration (pure Canvas 2D) ---
    function drawOriginalThumbnail(canvasEl) {
      if (!canvasEl) return;
      const g = canvasEl.getContext('2d');
      if (!g) return;
      const w = canvasEl.width;
      const h = canvasEl.height;
      const light = hostIsLight();

      const bg = light ? '#f8fafc' : '#111318';
      const sidebar = light ? '#eef2f6' : '#181b22';
      const line = light ? '#dbe3ec' : '#282d38';
      const chip = light ? '#cbd5e1' : '#323846';
      const composer = light ? '#ffffff' : '#1d212b';
      const accent = light ? '#64748b' : '#94a3b8';

      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Sidebar skeleton
      g.fillStyle = sidebar;
      g.fillRect(0, 0, Math.round(w * 0.24), h);
      g.fillStyle = line;
      g.fillRect(Math.round(w * 0.24), 0, 1, h);

      // Sidebar items
      g.fillStyle = chip;
      for (let i = 0; i < 4; i++) {
        const bw = Math.round(w * (i === 1 ? 0.16 : 0.13));
        g.fillRect(10, 18 + i * 16, bw, 6);
      }

      // Top title bar line
      g.fillStyle = line;
      g.fillRect(0, 11, w, 1);

      // Center conversation bubbles
      const cx = Math.round(w * 0.34);
      const cw = Math.round(w * 0.56);
      g.fillStyle = chip;
      g.fillRect(cx + Math.round(cw * 0.35), 24, Math.round(cw * 0.65), 11);
      g.fillStyle = line;
      g.fillRect(cx, 44, Math.round(cw * 0.82), 7);
      g.fillRect(cx, 56, Math.round(cw * 0.62), 7);

      // Composer box at bottom
      g.fillStyle = composer;
      g.fillRect(cx, h - 38, cw, 26);
      g.strokeStyle = line;
      g.lineWidth = 1.5;
      g.strokeRect(cx + 0.5, h - 37.5, cw - 1, 25);

      // Subtle slash-circle "Off" badge in center-right
      g.save();
      g.strokeStyle = accent;
      g.globalAlpha = 0.5;
      g.lineWidth = 1.8;
      g.beginPath();
      g.arc(cx + cw - 14, h - 25, 6, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.moveTo(cx + cw - 18, h - 21);
      g.lineTo(cx + cw - 10, h - 29);
      g.stroke();
      g.restore();
    }

    // --- Shadow DOM Floating Horizontal Preview Strip (above .surface-composer) ---
    function buildShadowUi() {
      if (pickerBuilt) return;
      hostEl = makeEl('div', { id: 'agy-theme-capsule-root' });
      if (isMac) hostEl.setAttribute('data-platform', 'darwin');
      document.body.appendChild(hostEl);
      shadowRoot = hostEl.attachShadow({ mode: 'open' });

      const styleNode = makeEl('style');
      styleNode.textContent = `
        :host {
          all: initial;
          position: fixed;
          inset: 0;
          width: 0;
          height: 0;
          z-index: 2147483000;
          pointer-events: none;
          font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          color: var(--at-fg, #edf0fa);
          --at-panel: #18181b;
          --at-card: #27272a;
          --at-fg: #f4f4f5;
          --at-muted: #a1a1aa;
          --at-border: #3f3f46;
          --at-accent: #60a5fa;
          --at-cta-fg: #0b1826;
        }
        * { box-sizing: border-box; }
        button, input, select { font: inherit; }
        button { cursor: pointer; }
        button:focus-visible, input:focus-visible, select:focus-visible {
          outline: 2px solid var(--at-accent);
          outline-offset: 2px;
        }
        [hidden] { display: none !important; }

        .strip {
          position: fixed;
          pointer-events: auto;
          -webkit-app-region: no-drag;
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 10px 12px 11px;
          border-radius: 14px;
          border: 1px solid color-mix(in srgb, var(--at-border) 68%, transparent);
          background: color-mix(in srgb, var(--at-panel) 90%, transparent);
          backdrop-filter: blur(22px) saturate(1.15);
          -webkit-backdrop-filter: blur(22px) saturate(1.15);
          color: var(--at-fg);
          box-shadow: 0 18px 48px rgba(0, 0, 0, 0.36), 0 2px 8px rgba(0, 0, 0, 0.16);
          max-width: calc(100vw - 24px);
        }
        .strip:not([hidden]) {
          animation: agy-strip-in 0.16s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes agy-strip-in {
          from { opacity: 0; transform: translateY(8px) scale(0.99); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        .strip-head {
          display: flex;
          align-items: center;
          gap: 8px;
          min-height: 26px;
        }
        .head-title {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.01em;
          white-space: nowrap;
        }
        .head-sep {
          color: var(--at-muted);
          opacity: 0.5;
          font-size: 11px;
        }
        .head-current {
          font-size: 12px;
          color: var(--at-fg);
          font-weight: 500;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 180px;
        }
        .head-badge {
          font-size: 10px;
          line-height: 1;
          padding: 3px 6px;
          border-radius: 9999px;
          color: var(--at-muted);
          background: color-mix(in srgb, var(--at-fg) 8%, transparent);
          white-space: nowrap;
        }
        .head-dirty {
          font-size: 10px;
          line-height: 1;
          padding: 3px 7px;
          border-radius: 9999px;
          color: var(--at-accent);
          background: color-mix(in srgb, var(--at-accent) 16%, transparent);
          border: 1px solid color-mix(in srgb, var(--at-accent) 32%, transparent);
          white-space: nowrap;
        }
        .spacer { flex: 1; min-width: 6px; }

        .head-actions {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }
        .btn-ghost {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          height: 26px;
          padding: 0 9px;
          border-radius: 9999px;
          border: 1px solid color-mix(in srgb, var(--at-border) 55%, transparent);
          background: color-mix(in srgb, var(--at-card) 72%, transparent);
          color: var(--at-fg);
          font-size: 11px;
          transition: background 0.12s ease, border-color 0.12s ease;
          white-space: nowrap;
        }
        .btn-ghost:hover,
        .btn-ghost[aria-expanded="true"] {
          background: color-mix(in srgb, var(--at-fg) 12%, var(--at-card));
          border-color: color-mix(in srgb, var(--at-accent) 45%, var(--at-border));
        }
        .btn-apply {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          height: 26px;
          padding: 0 11px;
          border-radius: 9999px;
          border: 1px solid transparent;
          background: var(--at-accent);
          color: var(--at-cta-fg);
          font-size: 11px;
          font-weight: 600;
          transition: filter 0.12s ease, transform 0.1s ease;
          white-space: nowrap;
        }
        .btn-apply:hover { filter: brightness(1.07); }
        .btn-apply:active { transform: scale(0.98); }

        .rail-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }
        .rail {
          display: flex;
          align-items: stretch;
          gap: 10px;
          overflow-x: auto;
          overflow-y: hidden;
          padding: 3px 2px 5px;
          scroll-behavior: smooth;
          scrollbar-width: thin;
          scrollbar-color: color-mix(in srgb, var(--at-muted) 35%, transparent) transparent;
          width: 100%;
        }
        .rail::-webkit-scrollbar { height: 5px; }
        .rail::-webkit-scrollbar-track { background: transparent; }
        .rail::-webkit-scrollbar-thumb {
          background: color-mix(in srgb, var(--at-muted) 35%, transparent);
          border-radius: 9999px;
        }

        .nav-arrow {
          position: absolute;
          top: 38%;
          transform: translateY(-50%);
          z-index: 4;
          width: 26px;
          height: 26px;
          border-radius: 9999px;
          border: 1px solid color-mix(in srgb, var(--at-border) 70%, transparent);
          background: color-mix(in srgb, var(--at-panel) 88%, transparent);
          backdrop-filter: blur(10px);
          color: var(--at-fg);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
          transition: opacity 0.15s ease, transform 0.15s ease;
        }
        .nav-arrow:hover {
          border-color: var(--at-accent);
        }
        .nav-arrow.left { left: 4px; }
        .nav-arrow.right { right: 4px; }
        .nav-arrow[data-hidden="1"] {
          opacity: 0;
          pointer-events: none;
        }

        .card {
          flex: 0 0 138px;
          width: 138px;
          display: flex;
          flex-direction: column;
          gap: 5px;
          padding: 0;
          border: 0;
          border-radius: 9px;
          background: transparent;
          color: var(--at-fg);
          text-align: left;
          position: relative;
        }
        .thumb-box {
          position: relative;
          width: 138px;
          aspect-ratio: 16 / 9;
          border-radius: 8px;
          overflow: hidden;
          border: 1.5px solid color-mix(in srgb, var(--at-border) 55%, transparent);
          background: var(--at-card);
          transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
        }
        .card:hover .thumb-box,
        .card:focus-visible .thumb-box {
          transform: translateY(-1px);
          border-color: color-mix(in srgb, var(--at-accent) 70%, var(--at-border));
        }
        .card[aria-pressed="true"] .thumb-box {
          border-color: var(--at-accent);
          box-shadow: 0 0 0 2px color-mix(in srgb, var(--at-accent) 32%, transparent);
        }
        .thumb-canvas {
          display: block;
          width: 100%;
          height: 100%;
        }
        .play-dot {
          position: absolute;
          top: 6px;
          right: 6px;
          width: 7px;
          height: 7px;
          border-radius: 9999px;
          background: var(--at-accent);
          box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.35);
          opacity: 0;
          transition: opacity 0.15s ease;
          pointer-events: none;
        }
        .card[data-playing="1"] .play-dot {
          opacity: 1;
          animation: agy-pulse-dot 1.1s ease-in-out infinite;
        }
        @keyframes agy-pulse-dot {
          0%, 100% { transform: scale(1); opacity: 0.95; }
          50% { transform: scale(1.25); opacity: 0.55; }
        }
        .card-meta {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 4px;
          padding: 0 2px;
          line-height: 1.25;
        }
        .card-name {
          font-size: 11px;
          font-weight: 500;
          color: var(--at-fg);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .card[aria-pressed="true"] .card-name {
          color: var(--at-accent);
        }
        .card-tag {
          font-size: 9.5px;
          color: var(--at-muted);
          white-space: nowrap;
          flex-shrink: 0;
        }

        .adjust-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px 14px;
          padding-top: 9px;
          border-top: 1px solid color-mix(in srgb, var(--at-border) 50%, transparent);
          font-size: 11px;
          color: var(--at-muted);
        }
        .adj-field {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          white-space: nowrap;
        }
        .adj-field select {
          height: 24px;
          padding: 0 7px;
          border-radius: 6px;
          border: 1px solid color-mix(in srgb, var(--at-border) 70%, transparent);
          background: var(--at-card);
          color: var(--at-fg);
          font-size: 11px;
          cursor: pointer;
        }
        .adj-field input[type="range"] {
          width: 92px;
          accent-color: var(--at-accent);
          cursor: pointer;
        }
        .adj-field input[type="checkbox"] {
          margin: 0;
          accent-color: var(--at-accent);
          cursor: pointer;
        }
        .adj-val {
          font-variant-numeric: tabular-nums;
          min-width: 30px;
          color: var(--at-fg);
        }
        .adj-disabled {
          opacity: 0.45;
          pointer-events: none;
        }

        .sr-status {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
        }

        @media (prefers-reduced-motion: reduce) {
          .strip:not([hidden]) { animation: none; }
          .thumb-box { transition: none; }
          .card[data-playing="1"] .play-dot { animation: none; }
        }
      `;
      shadowRoot.appendChild(styleNode);

      const strip = makeEl('section', {
        class: 'strip',
        id: 'agy-theme-strip',
        role: 'dialog',
        'aria-label': t('title'),
        hidden: ''
      });

      // Header row
      const head = makeEl('div', { class: 'strip-head' });
      const titleEl = makeEl('span', { class: 'head-title' });
      titleEl.appendChild(createThemeRibbonSvg(15));
      titleEl.appendChild(makeEl('span', { class: 'head-title-text' }, t('title')));

      const sep = makeEl('span', { class: 'head-sep', 'aria-hidden': 'true' }, '·');
      const currentLabel = makeEl('span', { class: 'head-current' });
      const kindBadge = makeEl('span', { class: 'head-badge' });
      const dirtyBadge = makeEl('span', { class: 'head-dirty', hidden: '' }, t('previewing'));
      const spacer = makeEl('span', { class: 'spacer' });

      const actions = makeEl('div', { class: 'head-actions' });
      const adjustBtn = makeEl('button', {
        type: 'button',
        class: 'btn-ghost btn-adjust',
        'aria-expanded': 'false',
        'aria-controls': 'agy-theme-adjust'
      });
      adjustBtn.appendChild(createSlidersSvg(11));
      adjustBtn.appendChild(makeEl('span', { class: 'btn-adjust-text' }, t('adjust')));

      const cancelBtn = makeEl('button', {
        type: 'button',
        class: 'btn-ghost btn-cancel'
      }, `${t('cancel')} (Esc)`);

      const applyBtn = makeEl('button', {
        type: 'button',
        class: 'btn-apply'
      });
      applyBtn.appendChild(createCheckSvg(11));
      applyBtn.appendChild(makeEl('span', { class: 'btn-apply-text' }, t('apply')));

      actions.appendChild(adjustBtn);
      actions.appendChild(cancelBtn);
      actions.appendChild(applyBtn);

      head.appendChild(titleEl);
      head.appendChild(sep);
      head.appendChild(currentLabel);
      head.appendChild(kindBadge);
      head.appendChild(dirtyBadge);
      head.appendChild(spacer);
      head.appendChild(actions);

      // Horizontal 16:9 thumbnail rail
      const railWrap = makeEl('div', { class: 'rail-wrap' });
      const leftNav = makeEl('button', {
        type: 'button',
        class: 'nav-arrow left',
        'aria-label': t('scrollLeft'),
        'data-hidden': '1'
      });
      leftNav.appendChild(createChevronSvg('left'));

      const rail = makeEl('div', { class: 'rail', role: 'listbox', 'aria-label': t('title') });

      const rightNav = makeEl('button', {
        type: 'button',
        class: 'nav-arrow right',
        'aria-label': t('scrollRight'),
        'data-hidden': '1'
      });
      rightNav.appendChild(createChevronSvg('right'));

      railWrap.appendChild(leftNav);
      railWrap.appendChild(rail);
      railWrap.appendChild(rightNav);

      // Collapsible tuning drawer
      const adjustBar = makeEl('div', { class: 'adjust-bar', id: 'agy-theme-adjust', hidden: '' });

      const glyphField = makeEl('label', { class: 'adj-field adj-glyphs' });
      glyphField.appendChild(makeEl('span', { class: 'lbl-glyphs' }, t('glyphs')));
      const glyphSelect = makeEl('select', { class: 'sel-glyphs', 'aria-label': t('glyphs') });
      for (const mode of GLYPH_MODES) {
        glyphSelect.appendChild(makeEl('option', { value: mode }, mode));
      }
      glyphField.appendChild(glyphSelect);

      const intensityField = makeEl('label', { class: 'adj-field adj-intensity' });
      intensityField.appendChild(makeEl('span', { class: 'lbl-intensity' }, t('intensity')));
      const intensityRange = makeEl('input', {
        type: 'range',
        class: 'rng-intensity',
        min: '15',
        max: '100',
        step: '1',
        'aria-label': t('intensity')
      });
      const intensityVal = makeEl('span', { class: 'adj-val val-intensity' }, '100%');
      intensityField.appendChild(intensityRange);
      intensityField.appendChild(intensityVal);

      const scaleField = makeEl('label', { class: 'adj-field adj-scale' });
      scaleField.appendChild(makeEl('span', { class: 'lbl-scale' }, t('grid')));
      const scaleSelect = makeEl('select', { class: 'sel-scale', 'aria-label': t('grid') });
      for (const mode of SCALE_MODES) {
        scaleSelect.appendChild(makeEl('option', { value: mode }, mode));
      }
      scaleField.appendChild(scaleSelect);

      const recolorField = makeEl('label', { class: 'adj-field adj-recolor' });
      const recolorBox = makeEl('input', { type: 'checkbox', class: 'chk-recolor' });
      recolorField.appendChild(recolorBox);
      recolorField.appendChild(makeEl('span', { class: 'lbl-recolor' }, t('recolor')));

      const pausedField = makeEl('label', { class: 'adj-field adj-paused' });
      const pausedBox = makeEl('input', { type: 'checkbox', class: 'chk-paused' });
      pausedField.appendChild(pausedBox);
      pausedField.appendChild(makeEl('span', { class: 'lbl-paused' }, t('paused')));

      const reactiveField = makeEl('label', { class: 'adj-field adj-reactive' });
      const reactiveBox = makeEl('input', { type: 'checkbox', class: 'chk-reactive' });
      reactiveField.appendChild(reactiveBox);
      reactiveField.appendChild(makeEl('span', { class: 'lbl-reactive' }, t('reactive')));

      adjustBar.appendChild(glyphField);
      adjustBar.appendChild(intensityField);
      adjustBar.appendChild(scaleField);
      adjustBar.appendChild(recolorField);
      adjustBar.appendChild(pausedField);
      adjustBar.appendChild(reactiveField);

      const srStatus = makeEl('div', { class: 'sr-status', 'aria-live': 'polite' });

      strip.appendChild(head);
      strip.appendChild(railWrap);
      strip.appendChild(adjustBar);
      strip.appendChild(srStatus);
      shadowRoot.appendChild(strip);

      // Events
      addListener(adjustBtn, 'click', () => {
        adjustOpen = !adjustOpen;
        adjustBar.hidden = !adjustOpen;
        adjustBtn.setAttribute('aria-expanded', String(adjustOpen));
        positionStrip();
      });

      addListener(cancelBtn, 'click', () => closePicker(false));
      addListener(applyBtn, 'click', () => closePicker(true));

      addListener(leftNav, 'click', () => {
        rail.scrollBy({ left: -296, behavior: 'smooth' });
      });
      addListener(rightNav, 'click', () => {
        rail.scrollBy({ left: 296, behavior: 'smooth' });
      });
      addListener(rail, 'scroll', updateRailNavArrows);

      // Vertical mouse wheel -> smooth horizontal scroll
      addListener(
        rail,
        'wheel',
        (e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.preventDefault();
            rail.scrollLeft += e.deltaY;
          }
        },
        { passive: false }
      );

      // Arrow key navigation across cards
      addListener(strip, 'keydown', (e) => {
        if (!pickerOpen) return;
        const target = e.target;
        const inControl =
          target && (target.tagName === 'SELECT' || (target.tagName === 'INPUT' && target.type === 'range'));
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          closePicker(false);
          return;
        }
        if (inControl) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
          const cards = Array.from(rail.querySelectorAll('.card'));
          if (!cards.length) return;
          e.preventDefault();
          e.stopPropagation();
          const currentId = effectivePrefs().theme;
          const focusedCard = target && target.closest ? target.closest('.card') : null;
          let idx = focusedCard ? cards.indexOf(focusedCard) : cards.findIndex((c) => c.dataset.themeId === currentId);
          if (idx < 0) idx = 0;
          if (e.key === 'ArrowRight') idx = Math.min(cards.length - 1, idx + 1);
          else if (e.key === 'ArrowLeft') idx = Math.max(0, idx - 1);
          else if (e.key === 'Home') idx = 0;
          else if (e.key === 'End') idx = cards.length - 1;
          const nextCard = cards[idx];
          nextCard.focus({ preventScroll: false });
          if (typeof nextCard.scrollIntoView === 'function') {
            nextCard.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          }
          previewThemeId(nextCard.dataset.themeId);
        } else if (e.key === 'Enter') {
          if (target && target.closest && target.closest('.card')) {
            e.preventDefault();
            e.stopPropagation();
            closePicker(true);
          }
        }
      });

      // Live draft controls inside adjust bar
      addListener(glyphSelect, 'change', () => {
        ensureDraft();
        draftPrefs.glyphs = GLYPH_MODES.includes(glyphSelect.value) ? glyphSelect.value : 'ascii';
        applyAll();
        renderAllStillThumbnails(true);
      });
      addListener(intensityRange, 'input', () => {
        ensureDraft();
        draftPrefs.intensity = Math.min(100, Math.max(15, Number(intensityRange.value) || 100));
        intensityVal.textContent = draftPrefs.intensity + '%';
        renderMainCanvas();
        syncStripState();
      });
      addListener(scaleSelect, 'change', () => {
        ensureDraft();
        draftPrefs.scale = SCALE_MODES.includes(scaleSelect.value) ? scaleSelect.value : 'normal';
        renderMainCanvas();
        syncStripState();
      });
      addListener(recolorBox, 'change', () => {
        ensureDraft();
        draftPrefs.recolor = Boolean(recolorBox.checked);
        applyAll();
      });
      addListener(pausedBox, 'change', () => {
        ensureDraft();
        draftPrefs.paused = Boolean(pausedBox.checked);
        applyAll();
      });
      addListener(reactiveBox, 'change', () => {
        ensureDraft();
        draftPrefs.reactive = Boolean(reactiveBox.checked);
        if (!draftPrefs.reactive) agentPulse = 0;
        syncStripState();
      });

      // Click outside closes strip and restores committed prefs
      addListener(document, 'pointerdown', (e) => {
        if (!pickerOpen) return;
        const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
        if (path.includes(hostEl)) return;
        // Let clicking the theme capsule itself toggle cleanly via its click handler
        for (let i = 0; i < path.length; i++) {
          const node = path[i];
          if (node && node.getAttribute && node.getAttribute('data-agy-theme-capsule') === '1') {
            return;
          }
        }
        closePicker(false);
      });

      // Global shortcut Ctrl+Alt+W / Cmd+Option+W, Esc, and /theme slash command
      addListener(
        document,
        'keydown',
        (e) => {
          if ((e.ctrlKey || e.metaKey) && e.altKey && e.code === 'KeyW') {
            e.preventDefault();
            e.stopPropagation();
            togglePicker();
            return;
          }
          if (e.key === 'Escape' && pickerOpen) {
            e.preventDefault();
            e.stopPropagation();
            closePicker(false);
            return;
          }
          if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
            const editor =
              e.target && e.target.closest
                ? e.target.closest('[contenteditable="true"],[contenteditable=""],textarea,input[type="text"]')
                : null;
            if (!editor) return;
            const rawText = String(editor.value !== undefined ? editor.value : editor.textContent || '')
              .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
              .trim();
            const match = rawText.match(/^\/themes?(?:\s+(.+))?$/i);
            if (!match) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            clearComposerEditor(editor);
            handleSlashCommand(match[1], editor.closest('.surface-composer') || editor);
          }
        },
        true
      );

      pickerBuilt = true;
      rebuildCards();
      refreshStripLabels();
    }

    function clearComposerEditor(editor) {
      try {
        if (editor.matches('textarea')) {
          const desc = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
          if (desc && desc.set) desc.set.call(editor, '');
          else editor.value = '';
          editor.dispatchEvent(new Event('input', { bubbles: true }));
        } else if (editor.matches('input')) {
          const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
          if (desc && desc.set) desc.set.call(editor, '');
          else editor.value = '';
          editor.dispatchEvent(new Event('input', { bubbles: true }));
        } else {
          const range = document.createRange && document.createRange();
          const sel = window.getSelection && window.getSelection();
          if (range && sel) {
            range.selectNodeContents(editor);
            sel.removeAllRanges();
            sel.addRange(range);
          }
          if (!document.execCommand || !document.execCommand('delete')) {
            editor.textContent = '';
          }
          editor.dispatchEvent(new Event('input', { bubbles: true }));
        }
      } catch (e) {}
    }

    function handleSlashCommand(rawArg, anchorEl) {
      const arg = String(rawArg || '').trim().toLowerCase();
      if (!arg) {
        openPicker(anchorEl);
        return;
      }
      if (['off', 'reset', 'stock', 'default', '关闭', '默认', '原厂'].includes(arg)) {
        applyThemeCommitted('off', true);
        return;
      }
      if (['random', 'shuffle', '随机'].includes(arg)) {
        const pool = themes.filter((item) => item.id !== committedPrefs.theme);
        const pick = (pool.length ? pool : themes)[Math.floor(Math.random() * (pool.length || themes.length))];
        if (pick) applyThemeCommitted(pick.id, true);
        return;
      }
      const found = themes.find(
        (item) =>
          item.id === arg ||
          item.name.toLowerCase() === arg ||
          item.nameZh.toLowerCase() === arg ||
          item.shortName.toLowerCase() === arg ||
          item.shortNameZh.toLowerCase() === arg ||
          item.name.toLowerCase().includes(arg) ||
          item.nameZh.toLowerCase().includes(arg)
      );
      if (found) {
        applyThemeCommitted(found.id, true);
      } else {
        openPicker(anchorEl);
      }
    }

    function createThemeCard(themeId, themeObj) {
      const lang = getLang();
      const isOff = themeId === 'off';
      const titleText = isOff ? I18N[lang].originalName : themeDisplayName(themeObj, lang);
      const tagText = isOff
        ? I18N[lang].originalSub
        : !themeObj.builtin
          ? I18N[lang].custom
          : themeObj.light
            ? I18N[lang].light
            : I18N[lang].dark;

      const card = makeEl('button', {
        type: 'button',
        class: 'card',
        role: 'option',
        'data-theme-id': themeId,
        'aria-pressed': 'false',
        'aria-label': `${titleText} (${tagText})`
      });

      const thumbBox = makeEl('span', { class: 'thumb-box' });
      const thumbCanvas = makeEl('canvas', {
        class: 'thumb-canvas',
        width: '240',
        height: '135',
        'aria-hidden': 'true'
      });
      const playDot = makeEl('span', { class: 'play-dot', 'aria-hidden': 'true' });
      thumbBox.appendChild(thumbCanvas);
      thumbBox.appendChild(playDot);

      const meta = makeEl('span', { class: 'card-meta', 'aria-hidden': 'true' });
      meta.appendChild(makeEl('span', { class: 'card-name' }, titleText));
      meta.appendChild(makeEl('span', { class: 'card-tag' }, tagText));

      card.appendChild(thumbBox);
      card.appendChild(meta);

      card.addEventListener('click', (e) => {
        e.preventDefault();
        previewThemeId(themeId);
      });
      card.addEventListener('pointerenter', () => {
        startHoverAnimation(themeId);
      });
      card.addEventListener('pointerleave', () => {
        if (hoveredCardId === themeId) stopHoverAnimation();
      });

      return card;
    }

    function rebuildCards() {
      if (!shadowRoot) return;
      const rail = shadowRoot.querySelector('.rail');
      if (!rail) return;
      while (rail.firstChild) rail.removeChild(rail.firstChild);

      rail.appendChild(createThemeCard('off', null));
      for (const themeObj of themes) {
        rail.appendChild(createThemeCard(themeObj.id, themeObj));
      }
      syncStripState();
      if (pickerOpen) {
        renderAllStillThumbnails(true);
        updateRailNavArrows();
      }
    }

    function refreshStripLabels() {
      if (!shadowRoot) return;
      const lang = getLang();
      lastKnownLang = lang;
      const dict = I18N[lang];

      const strip = shadowRoot.querySelector('.strip');
      if (strip) strip.setAttribute('aria-label', dict.title);
      const titleText = shadowRoot.querySelector('.head-title-text');
      if (titleText) titleText.textContent = dict.title;
      const dirtyBadge = shadowRoot.querySelector('.head-dirty');
      if (dirtyBadge) dirtyBadge.textContent = dict.previewing;
      const adjustText = shadowRoot.querySelector('.btn-adjust-text');
      if (adjustText) adjustText.textContent = dict.adjust;
      const cancelBtn = shadowRoot.querySelector('.btn-cancel');
      if (cancelBtn) cancelBtn.textContent = `${dict.cancel} (Esc)`;
      const applyText = shadowRoot.querySelector('.btn-apply-text');
      if (applyText) applyText.textContent = dict.apply;

      const leftNav = shadowRoot.querySelector('.nav-arrow.left');
      const rightNav = shadowRoot.querySelector('.nav-arrow.right');
      if (leftNav) leftNav.setAttribute('aria-label', dict.scrollLeft);
      if (rightNav) rightNav.setAttribute('aria-label', dict.scrollRight);

      const setTxt = (sel, val) => {
        const el = shadowRoot.querySelector(sel);
        if (el) el.textContent = val;
      };
      setTxt('.lbl-glyphs', dict.glyphs);
      setTxt('.lbl-intensity', dict.intensity);
      setTxt('.lbl-scale', dict.grid);
      setTxt('.lbl-recolor', dict.recolor);
      setTxt('.lbl-paused', dict.paused);
      setTxt('.lbl-reactive', dict.reactive);

      const glyphLabels = {
        ascii: dict.glyphAscii,
        braille: dict.glyphBraille,
        blocks: dict.glyphBlocks,
        katakana: dict.glyphKatakana
      };
      const selGlyphs = shadowRoot.querySelector('.sel-glyphs');
      if (selGlyphs) {
        for (const opt of selGlyphs.options) {
          opt.textContent = glyphLabels[opt.value] || opt.value;
        }
      }

      const scaleLabels = {
        fine: dict.scaleFine,
        normal: dict.scaleNormal,
        chunky: dict.scaleChunky
      };
      const selScale = shadowRoot.querySelector('.sel-scale');
      if (selScale) {
        for (const opt of selScale.options) {
          opt.textContent = scaleLabels[opt.value] || opt.value;
        }
      }

      // Update card titles & badges
      for (const card of shadowRoot.querySelectorAll('.card')) {
        const id = card.dataset.themeId;
        const themeObj = id === 'off' ? null : themeById.get(id);
        const nameEl = card.querySelector('.card-name');
        const tagEl = card.querySelector('.card-tag');
        const nameVal = id === 'off' ? dict.originalName : themeDisplayName(themeObj, lang);
        const tagVal =
          id === 'off'
            ? dict.originalSub
            : themeObj && !themeObj.builtin
              ? dict.custom
              : themeObj && themeObj.light
                ? dict.light
                : dict.dark;
        if (nameEl) nameEl.textContent = nameVal;
        if (tagEl) tagEl.textContent = tagVal;
        card.setAttribute('aria-label', `${nameVal} (${tagVal})`);
      }

      syncStripState();
    }

    function syncStripState() {
      if (!shadowRoot) return;
      const p = effectivePrefs();
      const themeObj = activeThemeObj(p);
      const off = !themeObj || p.theme === 'off';
      const lang = getLang();
      const dict = I18N[lang];

      const cur = shadowRoot.querySelector('.head-current');
      const kind = shadowRoot.querySelector('.head-badge');
      const dirty = shadowRoot.querySelector('.head-dirty');
      if (cur) cur.textContent = off ? dict.originalName : themeDisplayName(themeObj, lang);
      if (kind) kind.textContent = off ? dict.originalSub : themeObj.light ? dict.light : dict.dark;
      if (dirty) dirty.hidden = !(pickerOpen && draftPrefs && !prefsEqual(draftPrefs, committedPrefs));

      for (const card of shadowRoot.querySelectorAll('.card')) {
        const selected = card.dataset.themeId === p.theme;
        card.setAttribute('aria-pressed', String(selected));
        card.setAttribute('aria-selected', String(selected));
      }

      const selGlyphs = shadowRoot.querySelector('.sel-glyphs');
      const rngIntensity = shadowRoot.querySelector('.rng-intensity');
      const valIntensity = shadowRoot.querySelector('.val-intensity');
      const selScale = shadowRoot.querySelector('.sel-scale');
      const chkRecolor = shadowRoot.querySelector('.chk-recolor');
      const chkPaused = shadowRoot.querySelector('.chk-paused');
      const chkReactive = shadowRoot.querySelector('.chk-reactive');

      if (selGlyphs) {
        selGlyphs.value = p.glyphs;
        selGlyphs.disabled = off;
      }
      if (rngIntensity) {
        rngIntensity.value = String(p.intensity);
        rngIntensity.disabled = off;
      }
      if (valIntensity) valIntensity.textContent = p.intensity + '%';
      if (selScale) {
        selScale.value = p.scale;
        selScale.disabled = off;
      }
      if (chkRecolor) {
        chkRecolor.checked = p.recolor;
        chkRecolor.disabled = off;
      }
      if (chkPaused) {
        chkPaused.checked = p.paused;
        chkPaused.disabled = off;
      }
      if (chkReactive) {
        chkReactive.checked = p.reactive;
        chkReactive.disabled = off;
      }

      for (const fld of shadowRoot.querySelectorAll('.adj-field')) {
        fld.classList.toggle('adj-disabled', off);
      }
    }

    function updateRailNavArrows() {
      if (!shadowRoot) return;
      const rail = shadowRoot.querySelector('.rail');
      const leftNav = shadowRoot.querySelector('.nav-arrow.left');
      const rightNav = shadowRoot.querySelector('.nav-arrow.right');
      if (!rail || !leftNav || !rightNav) return;
      const canLeft = rail.scrollLeft > 4;
      const canRight = rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 4;
      leftNav.setAttribute('data-hidden', canLeft ? '0' : '1');
      rightNav.setAttribute('data-hidden', canRight ? '0' : '1');
    }

    function positionStrip() {
      if (!shadowRoot || !pickerOpen) return;
      const strip = shadowRoot.querySelector('.strip');
      if (!strip) return;

      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 800;

      const anchor =
        (anchorComposerEl && anchorComposerEl.isConnected ? anchorComposerEl : null) ||
        document.querySelector('.surface-composer') ||
        document.querySelector('.agy-composer-footer');

      let targetW = Math.min(820, vw - 24);
      let left = Math.round((vw - targetW) / 2);
      let bottomPx = 92;

      if (anchor) {
        const rect = anchor.getBoundingClientRect();
        if (rect.width > 40 && rect.height > 10) {
          targetW = Math.min(840, Math.max(Math.min(580, vw - 24), Math.round(rect.width)));
          targetW = Math.min(targetW, vw - 24);
          left = Math.round(rect.left + rect.width / 2 - targetW / 2);
          left = Math.max(12, Math.min(vw - targetW - 12, left));
          bottomPx = Math.max(12, Math.round(vh - rect.top + 10));
        }
      }

      strip.style.width = targetW + 'px';
      strip.style.left = left + 'px';
      strip.style.bottom = bottomPx + 'px';
      strip.style.top = 'auto';

      // Clamp if top overflows above viewport
      const sRect = strip.getBoundingClientRect();
      if (sRect.top < 10) {
        strip.style.bottom = 'auto';
        strip.style.top = '10px';
      }
      updateRailNavArrows();
    }

    // --- Thumbnail rendering: static still frames by default, single-card animation on hover ---
    function drawSingleThumbnail(canvasEl, themeId, tSec) {
      if (!canvasEl) return;
      if (themeId === 'off') {
        drawOriginalThumbnail(canvasEl);
        canvasEl.dataset.stillKey = 'off|' + (hostIsLight() ? 'l' : 'd');
        return;
      }
      const themeObj = themeById.get(themeId);
      if (!themeObj) return;
      const g = canvasEl.getContext('2d');
      if (!g) return;
      const glyphs = effectivePrefs().glyphs;
      engine.drawAsciiScene(g, canvasEl.width, canvasEl.height, themeObj, tSec, 1, null, {
        glyphs,
        scale: 'fine'
      });
      canvasEl.dataset.stillKey = glyphs;
    }

    function stopStillBatch() {
      if (stillBatchRaf) {
        cancelAnimationFrame(stillBatchRaf);
        stillBatchRaf = 0;
      }
    }

    function renderAllStillThumbnails(forceRedraw) {
      if (!shadowRoot || !pickerOpen) return;
      stopStillBatch();
      const glyphs = effectivePrefs().glyphs;
      const cards = Array.from(shadowRoot.querySelectorAll('.card'));
      const queue = [];

      for (const card of cards) {
        const id = card.dataset.themeId;
        const c = card.querySelector('canvas');
        if (!c) continue;
        const expectKey = id === 'off' ? 'off|' + (hostIsLight() ? 'l' : 'd') : glyphs;
        if (!forceRedraw && c.dataset.stillKey === expectKey) continue;
        queue.push([c, id]);
      }
      if (!queue.length) return;

      let idx = 0;
      const firstBatch = Math.min(10, queue.length);
      for (; idx < firstBatch; idx++) {
        const [c, id] = queue[idx];
        const tSec = cardTimes.has(id) ? cardTimes.get(id) : STILL_FRAME_TIME;
        drawSingleThumbnail(c, id, tSec);
      }
      if (idx >= queue.length) return;
      const pump = () => {
        stillBatchRaf = 0;
        if (!alive || !pickerOpen || document.hidden) return;
        for (let batch = 0; batch < 4 && idx < queue.length; batch++, idx++) {
          const [c, id] = queue[idx];
          const tSec = cardTimes.has(id) ? cardTimes.get(id) : STILL_FRAME_TIME;
          drawSingleThumbnail(c, id, tSec);
        }
        if (idx < queue.length) {
          stillBatchRaf = requestAnimationFrame(pump);
        }
      };
      stillBatchRaf = requestAnimationFrame(pump);
    }

    function stopHoverAnimation() {
      if (hoverRaf) {
        cancelAnimationFrame(hoverRaf);
        hoverRaf = 0;
      }
      if (shadowRoot && hoveredCardId) {
        const prevCard = shadowRoot.querySelector(`.card[data-theme-id="${hoveredCardId}"]`);
        if (prevCard) prevCard.removeAttribute('data-playing');
      }
      hoveredCardId = null;
    }

    function startHoverAnimation(themeId) {
      if (!pickerOpen || !shadowRoot) return;
      if (hoveredCardId === themeId && hoverRaf) return;
      stopHoverAnimation();
      hoveredCardId = themeId;

      if (themeId === 'off' || reducedMotion.matches) {
        const card = shadowRoot.querySelector(`.card[data-theme-id="${themeId}"]`);
        if (card && themeId === 'off') drawSingleThumbnail(card.querySelector('canvas'), 'off', 0);
        return;
      }

      const card = shadowRoot.querySelector(`.card[data-theme-id="${themeId}"]`);
      const canvasEl = card && card.querySelector('canvas');
      if (!card || !canvasEl) return;
      card.setAttribute('data-playing', '1');
      if (!cardTimes.has(themeId)) cardTimes.set(themeId, STILL_FRAME_TIME);
      hoverLastMs = performance.now();

      const step = (now) => {
        hoverRaf = 0;
        if (!alive || !pickerOpen || document.hidden || hoveredCardId !== themeId) return;
        if (now - hoverLastMs >= 36) {
          const dt = Math.min((now - hoverLastMs) / 1000, 0.1);
          hoverLastMs = now;
          const nextT = (cardTimes.get(themeId) || STILL_FRAME_TIME) + dt;
          cardTimes.set(themeId, nextT);
          drawSingleThumbnail(canvasEl, themeId, nextT);
        }
        hoverRaf = requestAnimationFrame(step);
      };
      hoverRaf = requestAnimationFrame(step);
    }

    // --- Picker open / draft preview / apply / cancel-restore ---
    function ensureDraft() {
      if (!draftPrefs) {
        draftPrefs = Object.assign({}, committedPrefs);
      }
    }

    function previewThemeId(themeId) {
      if (themeId !== 'off' && !themeById.has(themeId)) return false;
      ensureDraft();
      draftPrefs.theme = themeId;
      applyAll();
      emitChange('preview');
      return true;
    }

    function applyThemeCommitted(themeId, persist) {
      if (themeId !== 'off' && !themeById.has(themeId)) return false;
      committedPrefs.theme = themeId;
      if (draftPrefs) draftPrefs.theme = themeId;
      applyAll();
      if (persist !== false) persistPrefs(committedPrefs);
      const st = shadowRoot && shadowRoot.querySelector('.sr-status');
      if (st) {
        const themeObj = activeThemeObj(committedPrefs);
        st.textContent = themeObj ? `${t('statusApplied')}: ${themeDisplayName(themeObj)}` : t('statusRestored');
      }
      emitChange('apply');
      return true;
    }

    function openPicker(anchorEl) {
      if (!pickerBuilt) buildShadowUi();
      if (anchorEl) anchorComposerEl = anchorEl;
      if (!pickerOpen) {
        draftPrefs = Object.assign({}, committedPrefs);
      }
      pickerOpen = true;
      hideBtnTooltip();

      const strip = shadowRoot.querySelector('.strip');
      strip.hidden = false;
      if (getLang() !== lastKnownLang) {
        refreshStripLabels();
      } else {
        syncStripState();
      }
      positionStrip();
      renderAllFooterCapsules();
      renderAllStillThumbnails(false);

      const selectedCard =
        shadowRoot.querySelector(`.card[data-theme-id="${effectivePrefs().theme}"]`) ||
        shadowRoot.querySelector('.card');
      if (selectedCard) {
        if (typeof selectedCard.scrollIntoView === 'function') {
          selectedCard.scrollIntoView({ block: 'nearest', inline: 'center' });
        }
        if (typeof selectedCard.focus === 'function') {
          selectedCard.focus({ preventScroll: true });
        }
      }
      updateRailNavArrows();
      emitChange('openPicker');
    }

    function closePicker(commit) {
      if (!pickerOpen) return;
      pickerOpen = false;
      stopStillBatch();
      stopHoverAnimation();

      const strip = shadowRoot && shadowRoot.querySelector('.strip');
      if (strip) strip.hidden = true;

      if (commit && draftPrefs) {
        const changed = !prefsEqual(committedPrefs, draftPrefs);
        committedPrefs = Object.assign({}, draftPrefs);
        draftPrefs = null;
        applyAll();
        if (changed) persistPrefs(committedPrefs);
        const st = shadowRoot && shadowRoot.querySelector('.sr-status');
        if (st) {
          const themeObj = activeThemeObj(committedPrefs);
          st.textContent = themeObj ? `${t('statusApplied')}: ${themeDisplayName(themeObj)}` : t('statusRestored');
        }
        emitChange('commit');
      } else {
        // Cancel: discard draft and cleanly restore pre-open state
        draftPrefs = null;
        applyAll();
        emitChange('cancel');
      }
      renderAllFooterCapsules();
    }

    function togglePicker(anchorEl) {
      if (pickerOpen) {
        closePicker(false);
      } else {
        openPicker(anchorEl);
      }
    }

    // --- Full-window background canvas & animation loop ---
    function resizeCanvas() {
      const target = shellEl || sheetEl;
      if (!target || !bgCanvas || !bgCtx) return;
      const r = target.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      sceneWidth = Math.max(0, r.width);
      sceneHeight = Math.max(0, r.height);
      bgCanvas.width = Math.max(1, Math.round(sceneWidth * dpr));
      bgCanvas.height = Math.max(1, Math.round(sceneHeight * dpr));
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function syncLayout(skipRender) {
      if (pickerOpen) positionStrip();
      const target = shellEl || sheetEl;
      if (!target || !target.isConnected) return;
      const bounds = target.getBoundingClientRect();
      const currentSheet = document.querySelector('.agy-sheet') || target;
      const composerEl = currentSheet.querySelector('.surface-composer');
      const composerRect = composerEl ? composerEl.getBoundingClientRect() : null;
      const groupEl = composerEl && composerEl.closest ? composerEl.closest('[style*="--max-conversation-width"]') : null;
      const groupRect = groupEl ? groupEl.getBoundingClientRect() : null;
      const col = groupRect && groupRect.width ? groupRect : composerRect;
      const topBar = document.querySelector('.agy-shell > .shrink-0');
      const topHeight = Math.round((topBar && topBar.getBoundingClientRect().height) || 38);
      const next =
        col && col.width
          ? { l: Math.round(col.left - bounds.left), r: Math.round(col.right - bounds.left), t: topHeight }
          : { l: -1, r: -1, t: topHeight };
      if (!calmBox || next.l !== calmBox.l || next.r !== calmBox.r || next.t !== calmBox.t) {
        calmBox = next;
        if (!skipRender) renderMainCanvas();
      }
    }

    function renderMainCanvas() {
      const p = effectivePrefs();
      const themeObj = activeThemeObj(p);
      if (!bgCtx || !bgCanvas || !themeObj || p.theme === 'off' || bgCanvas.hidden) return;
      engine.drawAsciiScene(
        bgCtx,
        sceneWidth,
        sceneHeight,
        themeObj,
        animTime,
        0.35 + (0.65 * p.intensity) / 100,
        calmBox,
        {
          energy: agentEnergy,
          pulse: agentPulse,
          glyphs: p.glyphs,
          scale: p.scale
        }
      );
    }

    function scheduleAnimation() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTickMs = performance.now();
      const p = effectivePrefs();
      if (alive && !suspended && !document.hidden && !p.paused && p.theme !== 'off') {
        rafId = requestAnimationFrame(tick);
      }
    }

    function tick(now) {
      if (!alive || suspended) return;
      if (now - lastTickMs >= 33) {
        const dt = Math.min((now - lastTickMs) / 1000, 0.1);
        lastTickMs = now;
        const p = effectivePrefs();
        const targetEnergy = p.reactive && agentsActiveCount > 0 ? 1 : 0;
        agentEnergy += (targetEnergy - agentEnergy) * Math.min(1, dt * (targetEnergy ? 1.2 : 0.6));
        if (agentEnergy < 0.002) agentEnergy = 0;
        agentPulse = Math.max(0, agentPulse - dt / 1.8);
        animTime += dt * (1 + 0.8 * agentEnergy);
        renderMainCanvas();
      }
      rafId = requestAnimationFrame(tick);
    }

    function applyAll() {
      const p = effectivePrefs();
      const themeObj = activeThemeObj(p);
      const off = !themeObj || p.theme === 'off';

      applyAppearanceCss(themeObj, p);
      if (bgCanvas) bgCanvas.hidden = off;
      syncStripState();
      renderAllFooterCapsules();
      renderMainCanvas();
      syncLayout(true);
      scheduleAnimation();
    }

    function mountToHost() {
      const target = document.querySelector('.agy-shell') || document.querySelector('.agy-sheet');
      sheetEl = document.querySelector('.agy-sheet');
      renderAllFooterCapsules();

      if (!target) return;
      if (shellEl !== target || !bgCanvas || !bgCanvas.isConnected) {
        if (resizeObserver) resizeObserver.disconnect();
        if (resizeRaf) {
          cancelAnimationFrame(resizeRaf);
          resizeRaf = 0;
        }
        if (bgCanvas) bgCanvas.remove();
        shellEl = target;
        sampleOriginalChrome();
        bgCanvas = makeEl('canvas', { id: 'agy-theme-scene', 'aria-hidden': 'true' });
        Object.assign(bgCanvas.style, {
          position: 'absolute',
          inset: '0',
          width: '100%',
          height: '100%',
          zIndex: '-1',
          pointerEvents: 'none'
        });
        shellEl.prepend(bgCanvas);
        bgCtx = bgCanvas.getContext('2d', { alpha: false });
        if (typeof ResizeObserver === 'function') {
          resizeObserver = new ResizeObserver(() => {
            if (!resizeRaf) {
              resizeRaf = requestAnimationFrame(() => {
                resizeRaf = 0;
                if (!alive) return;
                resizeCanvas();
                syncLayout(true);
                renderMainCanvas();
              });
            }
          });
          resizeObserver.observe(shellEl);
        }
        resizeCanvas();
        applyAll();
      } else {
        const p = effectivePrefs();
        if (needsModeSync && p.theme !== 'off' && p.recolor) {
          setHostMode(activeThemeObj(p), false);
        } else {
          needsModeSync = false;
        }
        syncLayout();
      }
    }

    function pauseRuntime(keepAlive) {
      if (keepAlive) suspended = true;
      else alive = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (resizeRaf) {
        cancelAnimationFrame(resizeRaf);
        resizeRaf = 0;
      }
      stopStillBatch();
      stopHoverAnimation();
      if (layoutTimer) {
        clearTimeout(layoutTimer);
        layoutTimer = 0;
      }
      if (domObserver) domObserver.disconnect();
      if (resizeObserver) resizeObserver.disconnect();
    }

    function resumeRuntime() {
      suspended = false;
      if (domObserver) {
        domObserver.observe(document.getElementById('root') || document.body, {
          childList: true,
          subtree: true
        });
      }
      if (shellEl && shellEl.isConnected && resizeObserver) {
        resizeObserver.observe(shellEl);
      } else {
        mountToHost();
      }
      renderMainCanvas();
      syncLayout();
      scheduleAnimation();
    }

    function dispose() {
      pauseRuntime(false);
      if (unhookIpc) unhookIpc();
      for (const fn of cleanups) {
        try {
          fn();
        } catch (e) {}
      }
      cleanups.length = 0;
      setHostMode(null, true);
      delete document.body.dataset.agyThemesActive;
      delete document.body.dataset.agyThemesMode;
      if (bgCanvas) bgCanvas.remove();
      if (hostEl) hostEl.remove();
      if (styleEl) styleEl.remove();
      if (btnStyleEl) btnStyleEl.remove();
      if (btnTooltipEl) btnTooltipEl.remove();
      hoveredBtnTarget = null;
      for (const btn of document.querySelectorAll('[data-agy-theme-capsule="1"]')) {
        btn.remove();
      }
      if (originalChrome && windowAPI && typeof windowAPI.setTitleBarOverlay === 'function') {
        try {
          Promise.resolve(windowAPI.setTitleBarOverlay(originalChrome)).catch(() => {});
        } catch (e) {}
      }
      window.__AGY_THEME_CAPSULE_ACTIVE__ = false;
      delete window.__AGY_THEMES_API__;
    }

    // --- Consume any external themes queued before payload startup or exposed via bridge ---
    function loadQueuedAndBridgedExternalThemes() {
      try {
        if (Array.isArray(window.__AGY_THEMES_PENDING__)) {
          const queue = window.__AGY_THEMES_PENDING__.splice(0);
          for (const item of queue) {
            try {
              registerThemeInternal(item, false);
            } catch (e) {}
          }
        }
      } catch (e) {}

      const bridge = getBridge();
      if (bridge && typeof bridge.listExternalThemes === 'function') {
        try {
          Promise.resolve(bridge.listExternalThemes())
            .then((list) => {
              if (!Array.isArray(list)) return;
              for (const entry of list) {
                if (entry && typeof entry === 'object' && entry.id) {
                  try {
                    registerThemeInternal(entry, false);
                  } catch (e) {}
                }
              }
            })
            .catch(() => {});
        } catch (e) {}
      }
    }

    // --- Public API (for preload external theme loader, docs/index.html showcase, & tests) ---
    const api = {
      version: THEME_CAPSULE_VERSION,
      listThemes() {
        return themes.map(toPublicThemeMeta);
      },
      getTheme(id) {
        const found = themeById.get(sanitizeThemeId(id));
        return found ? toPublicThemeMeta(found) : null;
      },
      registerTheme(themeDef, opts) {
        return registerThemeInternal(themeDef, false, opts);
      },
      unregisterTheme(id) {
        const cleanId = sanitizeThemeId(id);
        if (!cleanId || builtinIdSet.has(cleanId)) return false;
        const idx = themes.findIndex((x) => x.id === cleanId);
        if (idx < 0) return false;
        themes.splice(idx, 1);
        themeById.delete(cleanId);
        engine.unregisterScene(cleanId);
        if (committedPrefs.theme === cleanId) {
          committedPrefs.theme = defaultThemeId;
          persistPrefs(committedPrefs);
        }
        if (draftPrefs && draftPrefs.theme === cleanId) {
          draftPrefs.theme = committedPrefs.theme;
        }
        if (pickerBuilt) rebuildCards();
        applyAll();
        emitChange('unregisterTheme');
        return true;
      },
      getPrefs() {
        return Object.assign({}, committedPrefs);
      },
      getEffectivePrefs() {
        return Object.assign({}, effectivePrefs());
      },
      applyTheme(id, opts) {
        const persist = !opts || opts.persist !== false;
        if (id === 'off') return applyThemeCommitted('off', persist);
        return applyThemeCommitted(sanitizeThemeId(id), persist);
      },
      previewTheme(id) {
        if (id === 'off') return previewThemeId('off');
        return previewThemeId(sanitizeThemeId(id));
      },
      updatePrefs(partial, opts) {
        const persist = !opts || opts.persist !== false;
        const next = sanitizePrefs(Object.assign({}, committedPrefs, partial || {}));
        committedPrefs = next;
        if (draftPrefs) {
          draftPrefs = sanitizePrefs(Object.assign({}, draftPrefs, partial || {}));
        }
        applyAll();
        if (persist) persistPrefs(committedPrefs);
        emitChange('updatePrefs');
        return Object.assign({}, committedPrefs);
      },
      openPicker(anchorEl) {
        openPicker(anchorEl);
      },
      closePicker(commit) {
        closePicker(Boolean(commit));
      },
      togglePicker(anchorEl) {
        togglePicker(anchorEl);
      },
      isPickerOpen() {
        return pickerOpen;
      },
      drawScene(ctx, width, height, themeOrId, seconds, strength, calm, fx) {
        const themeObj =
          typeof themeOrId === 'string'
            ? themeById.get(sanitizeThemeId(themeOrId)) || themes[0]
            : themeOrId || activeThemeObj() || themes[0];
        if (!themeObj) return;
        engine.drawAsciiScene(ctx, width, height, themeObj, seconds || 0, strength === undefined ? 1 : strength, calm, fx);
      },
      setAgentActiveCount(n) {
        onAgentActiveCount(n);
      },
      triggerAgentRipple() {
        triggerAgentRipple();
      },
      setLanguage(lang) {
        langOverride = lang === 'zh' || lang === 'en' ? lang : 'auto';
        refreshStripLabels();
        renderAllFooterCapsules();
      },
      getLanguage() {
        return getLang();
      },
      onChange(listener) {
        if (typeof listener !== 'function') return () => {};
        changeListeners.add(listener);
        return () => changeListeners.delete(listener);
      },
      dispose
    };

    window.__AGY_THEME_CAPSULE_ACTIVE__ = true;
    window.__AGY_THEME_CAPSULE_VERSION__ = THEME_CAPSULE_VERSION;
    window.__AGY_THEMES_API__ = api;

    function activate() {
      if (activated || !alive) return;
      const body = document.body;
      if (!body) {
        setTimeout(activate, 120);
        return;
      }
      activated = true;
      hookAgentSignals();

      committedPrefs = loadPersistedPrefsSyncOrAsync((asyncPrefs) => {
        if (!alive) return;
        committedPrefs = asyncPrefs;
        if (!pickerOpen) {
          applyAll();
          emitChange('bridgeLoaded');
        }
      });
      if (!alive) return;

      shellEl = document.querySelector('.agy-shell');
      sampleOriginalChrome();

      styleEl = makeEl('style', { id: 'agy-theme-capsule-style' });
      document.head.appendChild(styleEl);
      ensureButtonStyle();

      buildShadowUi();
      loadQueuedAndBridgedExternalThemes();
      mountToHost();

      domObserver = new MutationObserver((records) => {
        if (records && records.some((r) => Array.from(r.addedNodes || []).some((n) => n.nodeType === 1))) {
          needsModeSync = true;
        }
        // Immediately ensure footer trigger exists when composer mounts
        const footers = document.querySelectorAll('.agy-composer-footer');
        for (let i = 0; i < footers.length; i++) {
          if (!footers[i].querySelector('[data-agy-theme-capsule="1"]')) {
            renderFooterCapsule(footers[i]);
          }
        }
        if (!layoutTimer) {
          layoutTimer = setTimeout(() => {
            layoutTimer = 0;
            if (!alive) return;
            if (getLang() !== lastKnownLang) {
              refreshStripLabels();
              renderAllFooterCapsules();
            }
            mountToHost();
          }, 120);
        }
      });
      domObserver.observe(document.getElementById('root') || document.body, {
        childList: true,
        subtree: true
      });
      if (document.documentElement) {
        domObserver.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ['lang']
        });
      }

      addListener(window, 'resize', () => {
        resizeCanvas();
        syncLayout();
      });
      addListener(document, 'visibilitychange', () => {
        if (document.hidden) {
          stopStillBatch();
          stopHoverAnimation();
        } else {
          renderMainCanvas();
          syncLayout();
          if (pickerOpen) renderAllStillThumbnails(false);
        }
        scheduleAnimation();
      });
      addListener(window, 'pagehide', (e) => {
        if (!e || !e.persisted) dispose();
        else pauseRuntime(true);
      });
      addListener(window, 'pageshow', (e) => {
        if (e && e.persisted && alive && suspended) resumeRuntime();
      });
      if (reducedMotion && typeof reducedMotion.addEventListener === 'function') {
        addListener(reducedMotion, 'change', () => {
          if (reducedMotion.matches) {
            committedPrefs.paused = true;
            if (draftPrefs) draftPrefs.paused = true;
            applyAll();
            persistPrefs(committedPrefs);
          }
        });
      }
    }

    function startProbe() {
      if (isLikelyAntigravityHost()) {
        activate();
        return;
      }
      const delays = [1500, 4500, 10000];
      for (const delay of delays) {
        setTimeout(() => {
          if (!activated && alive && isLikelyAntigravityHost()) {
            activate();
          }
        }, delay);
      }
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startProbe, { once: true });
    } else {
      startProbe();
    }

    return api;
  }

  return {
    THEME_CAPSULE_VERSION,
    I18N,
    normalizeThemeDefinition,
    sanitizeThemeId,
    bootThemeCapsule
  };
});
