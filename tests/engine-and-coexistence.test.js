'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const installer = require('../install-theme-capsule');
const { createSuite, getRepoRoot } = require('./helpers');

const suite = createSuite('Theme Engine, Safety & Coexistence Tests');
const repoRoot = getRepoRoot();
const distPayloadPath = path.join(repoRoot, 'dist', 'theme-capsule-payload.js');

const EXPECTED_THEME_IDS = ['lagoon', 'koi', 'jelly', 'fireflies', 'snow', 'starry', 'radar', 'saturn'];
const REMOVED_LEGACY_IDS = [
    'clouds', 'aurora', 'boats', 'sakura', 'moon', 'dunes', 'rain', 'lanterns', 'meadow',
    'galaxy', 'bamboo', 'code', 'tide', 'autumn', 'alpine', 'retro', 'lava', 'catnap',
    'supercell', 'vents', 'candles', 'neon', 'blackhole', 'volcano', 'kelp', 'glitch',
    'peacock', 'blueprint', 'stainedglass', 'inkwash', 'glacier', 'balloons', 'reef',
    'popart', 'cranes', 'tea', 'oasis', 'lavender', 'windmills', 'island', 'opart', 'zen'
];

function createMockCanvasContext(canvasRef) {
    const ops = { fillRect: 0, fillText: 0, clearRect: 0, drawImage: 0 };
    return {
        ops,
        canvas: canvasRef || { width: 320, height: 180 },
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        font: '',
        textBaseline: '',
        textAlign: '',
        globalAlpha: 1,
        imageSmoothingEnabled: true,
        save() {},
        restore() {},
        scale() {},
        translate() {},
        rotate() {},
        setTransform() {},
        setLineDash() {},
        clearRect() { ops.clearRect++; },
        fillRect() { ops.fillRect++; },
        strokeRect() {},
        roundRect() {},
        fillText() { ops.fillText++; },
        drawImage() { ops.drawImage++; },
        measureText(t) { return { width: String(t || '').length * 8 }; },
        beginPath() {},
        closePath() {},
        clip() {},
        arc() {},
        ellipse() {},
        fill() {},
        stroke() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        bezierCurveTo() {},
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; }
    };
}

function createMockCanvas() {
    const canvas = {
        width: 320,
        height: 180,
        _ctx: null,
        getContext(kind) {
            if (kind === '2d') {
                if (!this._ctx) this._ctx = createMockCanvasContext(this);
                return this._ctx;
            }
            return null;
        }
    };
    return canvas;
}

/**
 * 极简 DOM + Shadow DOM 模拟器，用于无头验证 payload 在渲染进程中的挂载、交互与共存行为。
 */
function createMiniDom(hostname) {
    class MiniClassList {
        constructor(el) { this.el = el; this.set = new Set(); }
        add(...cls) { for (const c of cls) if (c) this.set.add(c); this._sync(); }
        remove(...cls) { for (const c of cls) this.set.delete(c); this._sync(); }
        contains(c) { return this.set.has(c); }
        toggle(c, force) {
            if (force === true) { this.add(c); return true; }
            if (force === false) { this.remove(c); return false; }
            if (this.has(c)) { this.remove(c); return false; }
            this.add(c); return true;
        }
        has(c) { return this.set.has(c); }
        _sync() { this.el._attrs.class = Array.from(this.set).join(' '); }
        _fromString(str) {
            this.set = new Set(String(str || '').split(/\s+/).filter(Boolean));
        }
    }

    class MiniElement {
        constructor(tagName, ownerDoc) {
            this.nodeType = 1;
            this.tagName = String(tagName || 'DIV').toUpperCase();
            this.ownerDocument = ownerDoc;
            this.parentNode = null;
            this.parentElement = null;
            this.children = [];
            this.childNodes = this.children;
            this._attrs = Object.create(null);
            this._listeners = Object.create(null);
            this.style = {
                _props: Object.create(null),
                setProperty(k, v) { this._props[k] = String(v); this[k] = String(v); },
                removeProperty(k) { delete this._props[k]; delete this[k]; },
                getPropertyValue(k) { return this._props[k] || ''; }
            };
            this.classList = new MiniClassList(this);
            this._textContent = '';
            this.value = '';
            this.shadowRoot = null;
            this.width = 320;
            this.height = 180;
            this.clientWidth = 320;
            this.clientHeight = 180;
            this.scrollLeft = 0;
            this.scrollWidth = 960;
            this._ctx2d = null;
            const self = this;
            this.dataset = new Proxy(Object.create(null), {
                get(target, prop) { return target[prop]; },
                set(target, prop, val) {
                    const str = String(val);
                    target[prop] = str;
                    const attrName = 'data-' + String(prop).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
                    self._attrs[attrName] = str;
                    return true;
                },
                deleteProperty(target, prop) {
                    delete target[prop];
                    const attrName = 'data-' + String(prop).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
                    delete self._attrs[attrName];
                    return true;
                }
            });
        }
        get textContent() {
            if (this.children.length > 0) {
                return this.children.map((c) => c.textContent || '').join('');
            }
            return this._textContent;
        }
        set textContent(v) {
            this.children.length = 0;
            this._textContent = v === null || v === undefined ? '' : String(v);
        }
        get id() { return this._attrs.id || ''; }
        set id(v) { this.setAttribute('id', v); }
        get lang() { return this._attrs.lang || ''; }
        set lang(v) { this.setAttribute('lang', v); }
        get className() { return this._attrs.class || ''; }
        set className(v) { this.setAttribute('class', v); }
        get firstChild() { return this.children[0] || null; }
        get lastChild() { return this.children[this.children.length - 1] || null; }
        get options() { return this.children.filter((c) => c.tagName === 'OPTION'); }
        get isConnected() {
            let cur = this;
            while (cur) {
                if (cur === this.ownerDocument.documentElement || cur === this.ownerDocument.body) return true;
                cur = cur.parentNode || cur.host;
            }
            return false;
        }
        setAttribute(k, v) {
            const key = String(k);
            const val = String(v);
            this._attrs[key] = val;
            if (key === 'class') this.classList._fromString(val);
            if (key.startsWith('data-')) {
                const camel = key.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
                this.dataset[camel] = val;
            }
        }
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; }
        hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); }
        removeAttribute(k) { delete this._attrs[k]; }
        appendChild(child) {
            if (!child) return child;
            if (child.parentNode) child.parentNode.removeChild(child);
            child.parentNode = this;
            child.parentElement = this;
            this.children.push(child);
            return child;
        }
        append(...nodes) {
            for (const n of nodes) {
                if (typeof n === 'string') this.appendChild(this.ownerDocument.createTextNode(n));
                else if (n) this.appendChild(n);
            }
        }
        prepend(...nodes) {
            for (let i = nodes.length - 1; i >= 0; i--) {
                const n = nodes[i];
                const node = typeof n === 'string' ? this.ownerDocument.createTextNode(n) : n;
                if (node) this.insertBefore(node, this.firstChild);
            }
        }
        replaceChildren(...nodes) {
            for (const c of this.children.slice()) this.removeChild(c);
            this.append(...nodes);
        }
        insertBefore(child, ref) {
            if (!ref) return this.appendChild(child);
            if (child.parentNode) child.parentNode.removeChild(child);
            const idx = this.children.indexOf(ref);
            child.parentNode = this;
            child.parentElement = this;
            if (idx < 0) this.children.push(child);
            else this.children.splice(idx, 0, child);
            return child;
        }
        removeChild(child) {
            const idx = this.children.indexOf(child);
            if (idx >= 0) {
                this.children.splice(idx, 1);
                child.parentNode = null;
                child.parentElement = null;
            }
            return child;
        }
        remove() {
            if (this.parentNode) this.parentNode.removeChild(this);
        }
        contains(other) {
            if (other === this) return true;
            for (const c of this.children) {
                if (c.contains && c.contains(other)) return true;
            }
            return false;
        }
        compareDocumentPosition(other) {
            if (other === this) return 0;
            if (this.parentNode && other && this.parentNode === other.parentNode) {
                const a = this.parentNode.children.indexOf(this);
                const b = this.parentNode.children.indexOf(other);
                if (a >= 0 && b >= 0) return a < b ? 4 : 2;
            }
            return 0;
        }
        attachShadow() {
            const sr = new MiniElement('#SHADOW-ROOT', this.ownerDocument);
            sr.host = this;
            this.shadowRoot = sr;
            return sr;
        }
        getContext(kind) {
            if (kind === '2d') {
                if (!this._ctx2d) this._ctx2d = createMockCanvasContext(this);
                return this._ctx2d;
            }
            return null;
        }
        getBoundingClientRect() {
            return { left: 100, top: 600, right: 900, bottom: 720, width: 800, height: 120 };
        }
        focus() {}
        blur() {}
        scrollIntoView() {}
        scrollBy(arg) {
            if (arg && typeof arg.left === 'number') this.scrollLeft += arg.left;
        }
        addEventListener(type, fn) {
            if (!this._listeners[type]) this._listeners[type] = [];
            this._listeners[type].push(fn);
        }
        removeEventListener(type, fn) {
            if (!this._listeners[type]) return;
            this._listeners[type] = this._listeners[type].filter((f) => f !== fn);
        }
        dispatchEvent(ev) {
            const list = (this._listeners[ev.type] || []).slice();
            for (const fn of list) fn.call(this, ev);
            return true;
        }
        click() {
            this.dispatchEvent({ type: 'click', target: this, currentTarget: this, preventDefault() {}, stopPropagation() {} });
        }
        matches(selector) {
            return matchSelector(this, selector);
        }
        closest(selector) {
            let cur = this;
            while (cur && cur.nodeType === 1) {
                if (matchSelector(cur, selector)) return cur;
                cur = cur.parentNode;
            }
            return null;
        }
        querySelectorAll(selector) {
            const out = [];
            const walk = (node) => {
                for (const c of node.children) {
                    if (matchSelector(c, selector)) out.push(c);
                    walk(c);
                }
            };
            walk(this);
            return out;
        }
        querySelector(selector) {
            const list = this.querySelectorAll(selector);
            return list[0] || null;
        }
    }

    function matchSingle(el, sel) {
        const s = sel.trim();
        if (!s || s === '*') return true;
        // Handle compound selectors like button[data-testid="x"].cls#id
        let rest = s;
        const attrMatches = [];
        rest = rest.replace(/\[([^\]=]+)(?:=["']?([^\]"']*)["']?)?\]/g, (_, k, v) => {
            attrMatches.push({ k: k.trim(), v });
            return '';
        });
        const classes = [];
        rest = rest.replace(/\.([A-Za-z0-9_-]+)/g, (_, c) => {
            classes.push(c);
            return '';
        });
        let idReq = '';
        rest = rest.replace(/#([A-Za-z0-9_-]+)/g, (_, id) => {
            idReq = id;
            return '';
        });
        const tagReq = rest.trim().toUpperCase();
        if (tagReq && el.tagName !== tagReq) return false;
        if (idReq && el.id !== idReq) return false;
        for (const c of classes) {
            if (!el.classList.contains(c)) return false;
        }
        for (const a of attrMatches) {
            if (a.v === undefined) {
                if (!el.hasAttribute(a.k)) return false;
            } else if (el.getAttribute(a.k) !== a.v) {
                return false;
            }
        }
        return true;
    }

    function matchSelector(el, selector) {
        if (!el || el.nodeType !== 1) return false;
        const groups = String(selector || '').split(',');
        for (const grp of groups) {
            const parts = grp.trim().split(/\s+/).filter(Boolean);
            if (parts.length === 0) continue;
            if (!matchSingle(el, parts[parts.length - 1])) continue;
            if (parts.length === 1) return true;
            // Match ancestor chain
            let idx = parts.length - 2;
            let cur = el.parentNode;
            while (cur && idx >= 0) {
                if (cur.nodeType === 1 && matchSingle(cur, parts[idx])) idx--;
                cur = cur.parentNode;
            }
            if (idx < 0) return true;
        }
        return false;
    }

    const doc = {
        readyState: 'complete',
        _listeners: Object.create(null),
        createElement(tag) { return new MiniElement(tag, doc); },
        createElementNS(_ns, tag) { return new MiniElement(tag, doc); },
        createTextNode(txt) { return { nodeType: 3, textContent: String(txt), parentNode: null }; },
        addEventListener(type, fn) {
            if (!this._listeners[type]) this._listeners[type] = [];
            this._listeners[type].push(fn);
        },
        removeEventListener(type, fn) {
            if (!this._listeners[type]) return;
            this._listeners[type] = this._listeners[type].filter((f) => f !== fn);
        },
        getElementById(id) {
            return this.documentElement.querySelector('#' + id);
        },
        querySelector(sel) { return this.documentElement.querySelector(sel); },
        querySelectorAll(sel) { return this.documentElement.querySelectorAll(sel); }
    };

    doc.documentElement = new MiniElement('html', doc);
    doc.head = new MiniElement('head', doc);
    doc.body = new MiniElement('body', doc);
    doc.documentElement.appendChild(doc.head);
    doc.documentElement.appendChild(doc.body);

    const storageMap = new Map();
    const localStorage = {
        getItem(k) { return storageMap.has(String(k)) ? storageMap.get(String(k)) : null; },
        setItem(k, v) { storageMap.set(String(k), String(v)); },
        removeItem(k) { storageMap.delete(String(k)); },
        clear() { storageMap.clear(); }
    };

    const winListeners = Object.create(null);
    const win = {
        document: doc,
        localStorage,
        location: { hostname: hostname || '127.0.0.1', pathname: '/', href: `https://${hostname || '127.0.0.1'}/` },
        navigator: { userAgent: 'Mozilla/5.0 Antigravity/2.0 Electron/34.0', language: 'zh-CN' },
        innerWidth: 1440,
        innerHeight: 900,
        devicePixelRatio: 1,
        matchMedia() { return { matches: false, addEventListener() {}, removeEventListener() {} }; },
        getComputedStyle(el) {
            return {
                getPropertyValue(k) { return el && el.style ? el.style.getPropertyValue(k) : ''; },
                position: 'relative',
                backgroundColor: 'rgb(16, 18, 24)'
            };
        },
        addEventListener(type, fn) {
            if (!winListeners[type]) winListeners[type] = [];
            winListeners[type].push(fn);
        },
        removeEventListener(type, fn) {
            if (!winListeners[type]) return;
            winListeners[type] = winListeners[type].filter((f) => f !== fn);
        },
        dispatchEvent(ev) {
            const list = (winListeners[ev.type] || []).slice();
            for (const fn of list) fn.call(win, ev);
            return true;
        },
        requestAnimationFrame() { return 1; },
        cancelAnimationFrame() {},
        setTimeout(fn) { return 1; },
        clearTimeout() {},
        setInterval() { return 1; },
        clearInterval() {},
        MutationObserver: class { observe() {} disconnect() {} },
        ResizeObserver: class { observe() {} disconnect() {} },
        CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
        Element: MiniElement,
        HTMLElement: MiniElement,
        HTMLCanvasElement: MiniElement,
        Node: { ELEMENT_NODE: 1, DOCUMENT_POSITION_PRECEDING: 2, DOCUMENT_POSITION_FOLLOWING: 4 },
        console: { log() {}, warn() {}, error() {} },
        performance: { now: () => Date.now() }
    };
    win.window = win;
    win.self = win;
    win.top = win;
    win.globalThis = win;

    return { win, doc, localStorage, MiniElement };
}

function mountAntigravityDomSkeleton(doc, options) {
    const opts = options || {};
    const includePulse = opts.includePulse !== false;
    const shell = doc.createElement('div');
    shell.className = 'agy-shell';
    const sheet = doc.createElement('div');
    sheet.className = 'agy-sheet';
    const composer = doc.createElement('div');
    composer.className = 'surface-composer';
    const footer = doc.createElement('div');
    footer.className = 'agy-composer-footer';

    let pulseCapsule = null;
    if (includePulse) {
        // Simulate optional coexisting Antigravity Pulse context capsule
        pulseCapsule = doc.createElement('div');
        pulseCapsule.setAttribute('data-agy-context-capsule', '1');
        pulseCapsule.className = 'h-7 rounded-full text-xs';
        pulseCapsule.textContent = '128 tok/s · 24%';
        footer.appendChild(pulseCapsule);
    }

    const permBtn = doc.createElement('button');
    permBtn.setAttribute('data-testid', 'permissions-selector-trigger');
    permBtn.className = 'h-7 rounded-full text-xs';
    permBtn.textContent = opts.permLabel || 'Turbo';

    footer.appendChild(permBtn);
    composer.appendChild(footer);
    sheet.appendChild(composer);
    shell.appendChild(sheet);
    doc.body.appendChild(shell);

    return { shell, sheet, composer, footer, pulseCapsule, permBtn };
}

suite.test('themes/index.js & src/scene-core.js expose exact 8 curated themes with zero legacy bloat', () => {
    const { BUILTIN_THEMES, BUILTIN_THEME_IDS } = require('../themes');
    const sceneCore = require('../src/scene-core');

    assert.deepStrictEqual(BUILTIN_THEME_IDS, EXPECTED_THEME_IDS);
    assert.strictEqual(BUILTIN_THEMES.length, 8);

    const engine = sceneCore.createSceneEngine({ createCanvas: createMockCanvas });
    for (const theme of BUILTIN_THEMES) {
        assert.ok(theme.id && theme.name, `Theme missing id/name: ${theme.id}`);
        assert.strictEqual(typeof theme.createScene, 'function', `Theme ${theme.id} missing createScene()`);
        if (theme.id === 'snow') {
            assert.strictEqual(Boolean(theme.light), true, 'snow must be a light theme (light: true)');
        } else {
            assert.strictEqual(Boolean(theme.light), false, `${theme.id} must be a dark theme (light: false)`);
        }

        engine.registerScene(theme.id, theme.createScene, theme);
        const ctx = createMockCanvasContext();
        engine.drawAsciiScene(ctx, 320, 180, theme, 4.2, 0.75, false, { glyphs: 'ascii', scale: 'normal' });
        assert.ok(ctx.ops.fillRect > 0 || ctx.ops.drawImage > 0, `Theme ${theme.id} should draw background`);
        assert.ok(ctx.ops.fillText > 0 || ctx.ops.drawImage > 0, `Theme ${theme.id} should draw ASCII glyphs or glyph atlas`);
    }

    // Check none of the 42 removed upstream scene definitions leaked into src/ or themes/
    const coreSrc = fs.readFileSync(path.join(repoRoot, 'src', 'scene-core.js'), 'utf8');
    const removedCount = REMOVED_LEGACY_IDS.filter((id) => new RegExp(`['"]${id}['"]\\s*:`).test(coreSrc)).length;
    assert.strictEqual(removedCount, 0, 'src/scene-core.js must not contain removed upstream scene definitions');
});

suite.test('dist/theme-capsule-payload.js exists, compiles, is CSP-safe, zero network & preserves MIT notice', () => {
    assert.strictEqual(fs.existsSync(distPayloadPath), true, 'dist/theme-capsule-payload.js must exist (run npm run build)');
    const raw = fs.readFileSync(distPayloadPath, 'utf8');
    assert.ok(raw.length > 10000, 'Built payload should be non-trivial');

    // Syntax check
    new vm.Script(raw);

    // Zero unsafe innerHTML / outerHTML / eval / remote network
    assert.strictEqual(/\.innerHTML\s*=/.test(raw), false, 'Must not assign innerHTML (strict CSP)');
    assert.strictEqual(/\.outerHTML\s*=/.test(raw), false, 'Must not assign outerHTML (strict CSP)');
    assert.strictEqual(/insertAdjacentHTML\s*\(/.test(raw), false, 'Must not call insertAdjacentHTML');
    assert.strictEqual(/\beval\s*\(/.test(raw), false, 'Must not call eval()');
    assert.strictEqual(/\bnew\s+Function\s*\(/.test(raw), false, 'Must not call new Function()');
    assert.strictEqual(/\bfetch\s*\(/.test(raw), false, 'Must not make network fetch() calls');
    assert.strictEqual(/\bXMLHttpRequest\b/.test(raw), false, 'Must not use XMLHttpRequest');
    assert.strictEqual(/\bnew\s+WebSocket\b/.test(raw), false, 'Must not open WebSocket');

    // MIT attribution preserved
    assert.ok(raw.includes('Mix4o445'), 'Must retain Mix4o445 attribution');
    assert.ok(raw.includes('MIT'), 'Must retain MIT license notice');

    // Fully decoupled from Antigravity Pulse language storage & removed bottom footer hints
    assert.strictEqual(raw.includes('__agy_ctx_lang__'), false, 'Must not depend on Antigravity Pulse __agy_ctx_lang__');
    assert.strictEqual(raw.includes('默认静帧省电'), false, 'Must not contain removed bottom hint line');
    assert.strictEqual(raw.includes('Enter 应用'), false, 'Must not contain removed keyboard hint line');

    // Never collide with or delete Antigravity native body[data-agy-theme] attribute
    assert.strictEqual(/dataset\.agyTheme\b/.test(raw), false, 'Must not read/write/delete native body.dataset.agyTheme');
    assert.strictEqual(/\[data-agy-theme(?:=|\])/.test(raw), false, 'Must use dedicated data-agy-themes-active instead of native data-agy-theme');
    assert.ok(raw.includes('data-agy-themes-active'), 'Must use dedicated data-agy-themes-active attribute');
    assert.ok(raw.includes('data-agy-themes-mode'), 'Must use dedicated data-agy-themes-mode attribute');

    // Custom tooltip, top-right black box fix & right side-panel frosted glass rules
    assert.ok(raw.includes('__agy_theme_btn_tooltip__'), 'Must include custom popover tooltip element');
    assert.ok(raw.includes('--shell-canvas:transparent!important'), 'Must override --shell-canvas to eliminate top-right black rectangle');
    assert.ok(raw.includes('toggle-aux-sidebar'), 'Must style top-right toggle-aux-sidebar cluster');
    assert.ok(raw.includes('window-controls-reserve'), 'Must clear window-controls-reserve solid background');
    assert.ok(raw.includes('right-cluster-fade'), 'Must clear right-cluster-fade black gradient');
    assert.ok(raw.includes('data-side-panel-focus-scope'), 'Must apply frosted glass blur to right side-panel scope');
    assert.ok(raw.includes('data-side-panel-strip'), 'Must style right side-panel header strip');
    assert.ok(raw.includes('data-side-panel-body'), 'Must style right side-panel body');
    assert.ok(raw.includes('animate-overview-panel'), 'Must apply single-layer glass to overview panel');
    assert.ok(raw.includes('battle-overview-dropdown'), 'Must apply single-layer glass to overview dropdown');
    assert.ok(raw.includes('overview-panel-overview-card'), 'Must style overview cards layout');
    assert.ok(raw.includes('side-question-tab-conversation'), 'Must clear /btw bottom gradient mask');

    // Finalized B3-0 x B3-5 icon palette + GPU hover spin keyframes
    for (const hex of ['#38BDF8', '#A855F7', '#F472B6', '#FBBF24', '#2DD4BF', '#60A5FA']) {
        assert.ok(raw.includes(hex), `Missing finalized B3-5 gradient stop ${hex}`);
    }
    assert.ok(raw.includes('agy-theme-ribbon-spin'), 'Must include hover spin keyframes');
    assert.ok(raw.includes('prefers-reduced-motion: reduce'), 'Must respect prefers-reduced-motion');

    // Version extractable by installer
    assert.strictEqual(installer.extractThemeVersionFromText(raw), '1.0.0');
});

suite.test('Full preload -> MAIN world E2E: built payload + bridge prefs + external themes + Pulse capsule coexistence', async () => {
    const rawPayload = fs.readFileSync(distPayloadPath, 'utf8');
    const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-themes-e2e-'));
    try {
        const themesDir = path.join(tmpHome, '.gemini', 'tools', 'agy-themes');
        fs.mkdirSync(themesDir, { recursive: true });

        // Drop one external JSON theme and one external JS theme into ~/.gemini/tools/agy-themes/
        fs.writeFileSync(path.join(themesDir, 'aurora-mini.json'), JSON.stringify({
            id: 'custom-night',
            name: 'Custom Night',
            nameZh: '自定义夜空',
            light: false,
            sky: '#090c14',
            floor: '#111829',
            ink: '#80e5ff',
            accent: '#62d4ff',
            baseScene: 'starry'
        }), 'utf8');
        fs.writeFileSync(path.join(themesDir, 'emerald-wave.js'), `
            module.exports = {
                id: 'emerald-wave',
                name: 'Emerald Wave',
                nameZh: '翡翠波纹',
                light: false,
                sky: '#071411',
                floor: '#0d2621',
                ink: '#5eead4',
                accent: '#2dd4bf',
                createScene() {
                    return {
                        pal: ['#071411', '#2dd4bf', '#5eead4'],
                        f(x, y, t, o) { o.t = 6; o.c = 1; }
                    };
                }
            };
        `, 'utf8');

        const { win, doc } = createMiniDom('127.0.0.1');
        const { footer, pulseCapsule } = mountAntigravityDomSkeleton(doc);
        const mainCtx = vm.createContext(win);

        const snippet = installer.buildThemeCapsuleSnippet(rawPayload);
        const mockElectron = {
            contextBridge: {
                exposeInMainWorld(name, api) {
                    win[name] = api;
                }
            },
            webFrame: {
                executeJavaScript(code) {
                    vm.runInContext(code, mainCtx);
                    return Promise.resolve();
                }
            }
        };
        const mockOs = Object.assign({}, os, { homedir: () => tmpHome });
        const preloadSandbox = {
            electron_1: mockElectron,
            require(mod) {
                if (mod === 'fs') return fs;
                if (mod === 'path') return path;
                if (mod === 'os') return mockOs;
                if (mod === 'electron') return mockElectron;
                throw new Error('Unexpected require: ' + mod);
            },
            process,
            Buffer,
            document: { readyState: 'complete', addEventListener() {} },
            window: { addEventListener() {} },
            setTimeout() { return 0; },
            console
        };

        vm.runInNewContext(snippet, preloadSandbox);
        await new Promise((r) => setImmediate(r));
        await new Promise((r) => setImmediate(r));

        assert.strictEqual(win.__AGY_THEME_CAPSULE_ACTIVE__, true, 'Payload must activate cleanly');
        assert.ok(win.__AGY_THEMES_API__, 'Must expose window.__AGY_THEMES_API__');
        assert.ok(win.__AGY_THEME_BRIDGE__ && win.__AGY_THEME_BRIDGE__.available === true, 'Bridge must be exposed');

        // Verify all 8 curated themes + both external themes registered
        const listedIds = Array.from(win.__AGY_THEMES_API__.listThemes(), (t) => t.id);
        for (const id of EXPECTED_THEME_IDS) {
            assert.ok(listedIds.includes(id), `Missing curated theme: ${id}`);
        }
        assert.ok(listedIds.includes('custom-night'), 'External JSON theme must auto-register');
        assert.ok(listedIds.includes('emerald-wave'), 'External JS theme must auto-register');

        // Verify composer footer coexistence: Pulse capsule untouched & theme capsule mounted beside it
        assert.strictEqual(footer.contains(pulseCapsule), true, 'Context capsule must remain mounted');
        assert.strictEqual(pulseCapsule.getAttribute('data-agy-context-capsule'), '1');
        assert.ok(footer.children.length >= 3, 'Theme capsule trigger button should be mounted in .agy-composer-footer');

        // Verify preview -> cancel restores previous theme, apply persists via bridge to disk!
        win.__AGY_THEMES_API__.openPicker();
        assert.strictEqual(win.__AGY_THEMES_API__.isPickerOpen(), true);
        const beforeTheme = win.__AGY_THEMES_API__.getPrefs().theme;
        win.__AGY_THEMES_API__.previewTheme('koi');
        assert.strictEqual(win.__AGY_THEMES_API__.getEffectivePrefs().theme, 'koi');
        win.__AGY_THEMES_API__.closePicker(false);
        assert.strictEqual(win.__AGY_THEMES_API__.getEffectivePrefs().theme, beforeTheme, 'Cancel must restore previous theme');

        // Apply theme and wait async saveQueue flush
        win.__AGY_THEMES_API__.applyTheme('starry');
        await new Promise((r) => setTimeout(r, 20));
        const prefsFile = path.join(tmpHome, '.gemini', 'config', 'agy-theme-prefs.json');
        assert.strictEqual(fs.existsSync(prefsFile), true, 'Bridge must write ~/.gemini/config/agy-theme-prefs.json');
        const savedPrefs = JSON.parse(fs.readFileSync(prefsFile, 'utf8'));
        assert.strictEqual(savedPrefs.theme, 'starry');

        // Verify dynamic unregisterTheme works on custom themes but protects built-in themes
        assert.strictEqual(win.__AGY_THEMES_API__.unregisterTheme('lagoon'), false);
        assert.strictEqual(win.__AGY_THEMES_API__.unregisterTheme('emerald-wave'), true);

        // Clean dispose
        win.__AGY_THEMES_API__.dispose();
    } finally {
        fs.rmSync(tmpHome, { recursive: true, force: true });
    }
});

suite.test('Web / sandbox fallback: works via localStorage when bridge is absent, and exits silently on mail.google.com', async () => {
    const rawPayload = fs.readFileSync(distPayloadPath, 'utf8');

    // 1. Excluded Google host (mail.google.com) -> must exit silently without activating
    const { win: mailWin } = createMiniDom('mail.google.com');
    mailWin.navigator.userAgent = 'Mozilla/5.0 Chrome/134.0';
    vm.runInNewContext(rawPayload, mailWin);
    assert.strictEqual(Boolean(mailWin.__AGY_THEME_CAPSULE_ACTIVE__), false, 'Must not activate on mail.google.com');

    // 2. Web Antigravity host without bridge -> uses localStorage fallback
    const { win: webWin, doc: webDoc, localStorage } = createMiniDom('antigravity.google');
    webWin.navigator.userAgent = 'Mozilla/5.0 Chrome/134.0';
    mountAntigravityDomSkeleton(webDoc);
    vm.runInNewContext(rawPayload, webWin);

    assert.strictEqual(webWin.__AGY_THEME_CAPSULE_ACTIVE__, true);
    webWin.__AGY_THEMES_API__.applyTheme('saturn');
    await new Promise((r) => setTimeout(r, 20));
    const stored = JSON.parse(localStorage.getItem('agy_themes_prefs_v1'));
    assert.strictEqual(stored.theme, 'saturn');
    webWin.__AGY_THEMES_API__.dispose();
});

suite.test('Standalone frameless button, custom tooltip, top-right & side-panel glass fixes, and native data-agy-theme preservation', async () => {
    const rawPayload = fs.readFileSync(distPayloadPath, 'utf8');

    const getThemeCss = (doc) =>
        doc.head.children
            .filter((el) => el.tagName === 'STYLE' && el.id !== 'agy-theme-btn-style')
            .map((el) => el.textContent)
            .join('\n');

    // Case A: Chinese host WITHOUT Antigravity Pulse capsule (with native Antigravity 2.0 body[data-agy-theme])
    const { win: zhWin, doc: zhDoc } = createMiniDom('127.0.0.1');
    zhDoc.documentElement.lang = 'zh-CN';
    zhWin.navigator.language = 'zh-CN';
    zhDoc.body.setAttribute('data-agy-theme', '');
    const { footer: zhFooter, permBtn: zhPermBtn } = mountAntigravityDomSkeleton(zhDoc, {
        includePulse: false,
        permLabel: '快速模式'
    });
    assert.strictEqual(zhFooter.querySelector('[data-agy-context-capsule="1"]'), null, 'Precondition: no Pulse capsule');

    vm.runInNewContext(rawPayload, zhWin);
    assert.strictEqual(zhWin.__AGY_THEME_CAPSULE_ACTIVE__, true);
    assert.strictEqual(zhDoc.body.hasAttribute('data-agy-theme'), true, 'Native host data-agy-theme must stay intact after activation');
    assert.ok(zhDoc.body.dataset.agyThemesActive, 'Plugin must set dedicated data-agy-themes-active');

    const zhBtn = zhFooter.querySelector('[data-agy-theme-capsule="1"]');
    assert.ok(zhBtn, 'Theme button must mount standalone without Pulse capsule');
    assert.strictEqual(zhBtn.parentNode, zhFooter, 'Must mount directly in .agy-composer-footer without extra wrapper');
    assert.ok(
        zhFooter.children.indexOf(zhBtn) < zhFooter.children.indexOf(zhPermBtn),
        'Standalone theme button must be placed to the left of permissions-selector-trigger'
    );

    // Must NEVER set native title attribute (no ugly OS black rectangle tooltip)
    assert.strictEqual(zhBtn.hasAttribute('title'), false, 'Button must NOT have native title attribute');
    assert.strictEqual(zhBtn.getAttribute('title'), null);

    // Frameless native styling classes & dedicated persistent style tag
    for (const cls of ['h-7', 'rounded-full', 'px-2', 'text-xs', 'text-secondary-foreground', 'hover:bg-secondary']) {
        assert.ok(zhBtn.classList.contains(cls), `Missing native button class: ${cls}`);
    }
    const btnStyle = zhDoc.getElementById('agy-theme-btn-style');
    assert.ok(btnStyle, 'Must inject #agy-theme-btn-style');
    assert.ok(btnStyle.textContent.includes('border: 0'));
    assert.ok(btnStyle.textContent.includes('background-color: transparent'));
    assert.ok(btnStyle.textContent.includes('font-family: inherit'));
    assert.ok(btnStyle.textContent.includes('@keyframes agy-theme-ribbon-spin'));
    assert.ok(btnStyle.textContent.includes('prefers-reduced-motion: reduce'));

    // No legacy color dot; finalized B3-0 x B3-5 SVG icon (viewBox 0 0 20 20, 15x15, 3 unique gradients & 3 ellipses)
    assert.strictEqual(zhBtn.querySelector('.agy-theme-dot'), null, 'Must remove legacy .agy-theme-dot');
    const btnSvg = zhBtn.querySelector('svg');
    assert.ok(btnSvg, 'Button must contain native SVG icon');
    assert.strictEqual(btnSvg.getAttribute('viewBox'), '0 0 20 20');
    assert.strictEqual(btnSvg.getAttribute('width'), '15');
    assert.strictEqual(btnSvg.getAttribute('height'), '15');
    const btnGrads = btnSvg.querySelectorAll('linearGradient');
    const btnEllipses = btnSvg.querySelectorAll('ellipse');
    assert.strictEqual(btnGrads.length, 3, 'B3-0 x B3-5 icon must have 3 linearGradients');
    assert.strictEqual(btnEllipses.length, 3, 'B3-0 x B3-5 icon must have 3 ribbon ellipses');
    const btnGradIds = btnGrads.map((g) => g.getAttribute('id'));
    assert.strictEqual(new Set(btnGradIds).size, 3, 'Gradient IDs inside icon must be unique');

    // Fixed Chinese label "主题" regardless of active theme; custom popover tooltip reflects active theme
    const zhLabel = zhBtn.querySelector('.agy-theme-label');
    assert.ok(zhLabel);
    assert.strictEqual(zhLabel.textContent, '主题');
    zhWin.__AGY_THEMES_API__.applyTheme('koi', { persist: false });
    assert.strictEqual(zhLabel.textContent, '主题', 'Label must remain fixed "主题" after switching theme');
    assert.strictEqual(zhBtn.hasAttribute('title'), false, 'Must remain free of native title after switching theme');
    assert.strictEqual(zhDoc.body.dataset.agyThemesActive, 'koi');
    assert.strictEqual(zhDoc.body.dataset.agyThemesMode, 'dark');

    // Hover button -> custom popover tooltip #__agy_theme_btn_tooltip__ displays "主题：锦鲤池塘"
    zhBtn.dispatchEvent({ type: 'mouseenter', target: zhBtn });
    const zhTip = zhDoc.getElementById('__agy_theme_btn_tooltip__');
    assert.ok(zhTip, 'Must create custom tooltip #__agy_theme_btn_tooltip__');
    assert.strictEqual(zhTip.style.opacity, '1');
    assert.strictEqual(zhTip.textContent, '主题：锦鲤池塘');
    assert.strictEqual(zhTip.style.backgroundColor, '#18181B', 'Dark theme tooltip should use dark popover surface');
    assert.ok(String(zhTip.style.cssText || '').includes('border-radius: 6px'));

    // Verify full-window dark theme CSS fixes top-right black box, overview 3-mode glass & single-layer right side-panel glass (no 3x dark stacking)
    const darkCss = getThemeCss(zhDoc);
    assert.ok(darkCss.includes('--shell-canvas:transparent!important'), 'Dark recolor CSS must clear --shell-canvas');
    assert.ok(darkCss.includes('toggle-aux-sidebar'), 'Dark recolor CSS must fix toggle-aux-sidebar container');
    assert.ok(darkCss.includes('window-controls-reserve'), 'Dark recolor CSS must clear window-controls-reserve');
    assert.ok(darkCss.includes('right-cluster-fade'), 'Dark recolor CSS must clear right-cluster-fade');
    assert.ok(darkCss.includes('.animate-overview-panel:not(.bg-transparent)'), 'Overview floating card must use single-layer glass');
    assert.ok(darkCss.includes('[data-popover-popup]:has([data-testid="battle-overview-dropdown"])'), 'Overview dropdown must use single-layer glass');
    assert.ok(darkCss.includes('[data-testid="overview-panel-overview-card"]'), 'Overview cards layout must use single-layer glass');
    assert.ok(darkCss.includes('[data-side-panel-focus-scope="true"]:has(> [data-side-panel-body])'), 'Outer right side-panel scope must carry single-layer glass');
    assert.ok(darkCss.includes('[data-side-panel-body] [data-side-panel-focus-scope="true"]'), 'Nested inner focus-scope must be cleared to prevent triple dark stacking');
    assert.ok(darkCss.includes('[data-testid="side-question-tab-conversation"] > .pointer-events-none'), '/btw bottom fade mask must be cleared');
    assert.ok(darkCss.includes('backdrop-filter:blur('), 'Outer glass surfaces must apply backdrop-filter blur');
    assert.ok(darkCss.includes('backdrop-filter:none!important'), 'Inner nested layers must disable duplicate backdrop-filter');

    // Verify wallpaper-only mode (recolor: false) ALSO applies top-right fix, overview glass & single-layer side-panel glass
    zhWin.__AGY_THEMES_API__.updatePrefs({ recolor: false }, { persist: false });
    const wpOnlyCss = getThemeCss(zhDoc);
    assert.ok(wpOnlyCss.includes('--shell-canvas:transparent!important'), 'Wallpaper-only CSS must clear --shell-canvas');
    assert.ok(wpOnlyCss.includes('.animate-overview-panel:not(.bg-transparent)'), 'Wallpaper-only CSS must glass overview card');
    assert.ok(wpOnlyCss.includes('[data-side-panel-focus-scope="true"]:has(> [data-side-panel-body])'), 'Wallpaper-only CSS must apply single-layer glass to outer side-panel');
    assert.ok(wpOnlyCss.includes('backdrop-filter:blur('), 'Wallpaper-only side-panel must have backdrop-filter blur');
    assert.ok(wpOnlyCss.includes('backdrop-filter:none!important'), 'Wallpaper-only inner nested scope must avoid duplicate blur');
    zhWin.__AGY_THEMES_API__.updatePrefs({ recolor: true }, { persist: false });

    // Open picker strip -> tooltip MUST auto-hide & stay hidden on mouseenter while strip is open
    zhWin.__AGY_THEMES_API__.openPicker();
    assert.strictEqual(zhBtn.getAttribute('aria-expanded'), 'true');
    assert.strictEqual(zhTip.style.opacity, '0', 'Tooltip must hide automatically when preview strip opens');
    zhBtn.dispatchEvent({ type: 'mouseenter', target: zhBtn });
    assert.strictEqual(zhTip.style.opacity, '0', 'Tooltip must not reappear while preview strip is open');

    const hostEl = zhDoc.body.children.find((el) => el.shadowRoot);
    assert.ok(hostEl && hostEl.shadowRoot, 'Floating preview strip must use Shadow DOM');
    const strip = hostEl.shadowRoot.querySelector('.strip');
    assert.ok(strip, 'Shadow DOM must contain .strip container');
    const childClasses = strip.children.map((c) => c.className);
    assert.deepStrictEqual(
        childClasses,
        ['strip-head', 'rail-wrap', 'adjust-bar', 'sr-status'],
        'Strip must contain only strip-head, rail-wrap, adjust-bar, and sr-status (no visible bottom hint row)'
    );
    const headSvg = strip.querySelector('.strip-head svg');
    assert.ok(headSvg, 'Strip header should display matching ribbon icon');
    const headGradIds = headSvg.querySelectorAll('linearGradient').map((g) => g.getAttribute('id'));
    assert.strictEqual(headGradIds.length, 3);
    for (const id of headGradIds) {
        assert.strictEqual(btnGradIds.includes(id), false, `Header SVG gradient ID ${id} must not collide with button SVG`);
    }
    zhWin.__AGY_THEMES_API__.closePicker(false);

    // Switch to off -> tooltip shows "主题：原厂默认", plugin attrs cleared, native data-agy-theme preserved!
    zhWin.__AGY_THEMES_API__.applyTheme('off', { persist: false });
    assert.strictEqual(zhLabel.textContent, '主题', 'Label must remain fixed "主题" in off mode');
    assert.strictEqual(zhDoc.body.dataset.agyThemesActive, undefined);
    assert.strictEqual(zhDoc.body.hasAttribute('data-agy-theme'), true, 'Switching to off MUST NOT delete native host data-agy-theme');
    assert.ok(zhDoc.getElementById('agy-theme-btn-style'), '#agy-theme-btn-style must stay alive in off mode');
    zhBtn.dispatchEvent({ type: 'mouseenter', target: zhBtn });
    assert.strictEqual(zhTip.style.opacity, '1');
    assert.strictEqual(zhTip.textContent, '主题：原厂默认');
    zhBtn.dispatchEvent({ type: 'mouseleave', target: zhBtn });
    assert.strictEqual(zhTip.style.opacity, '0', 'Tooltip must hide immediately on mouseleave');

    zhWin.__AGY_THEMES_API__.dispose();
    assert.strictEqual(zhDoc.getElementById('__agy_theme_btn_tooltip__'), null, 'dispose() must remove custom tooltip');
    assert.strictEqual(zhDoc.body.hasAttribute('data-agy-theme'), true, 'dispose() MUST NOT delete native host data-agy-theme');

    // Case B: English host WITHOUT Antigravity Pulse capsule (testing light theme "snow" + off tooltip)
    const { win: enWin, doc: enDoc } = createMiniDom('127.0.0.1');
    enDoc.documentElement.lang = 'en';
    enWin.navigator.language = 'en-US';
    enDoc.body.setAttribute('data-agy-theme', '');
    const { footer: enFooter } = mountAntigravityDomSkeleton(enDoc, {
        includePulse: false,
        permLabel: 'Turbo'
    });
    vm.runInNewContext(rawPayload, enWin);

    const enBtn = enFooter.querySelector('[data-agy-theme-capsule="1"]');
    assert.ok(enBtn, 'English standalone theme button must mount');
    assert.strictEqual(enBtn.hasAttribute('title'), false, 'English button must NOT have native title attribute');
    const enLabel = enBtn.querySelector('.agy-theme-label');
    assert.strictEqual(enLabel.textContent, 'Theme', 'English client must show fixed "Theme"');

    enWin.__AGY_THEMES_API__.applyTheme('snow', { persist: false });
    assert.strictEqual(enLabel.textContent, 'Theme', 'English label must remain fixed "Theme" after theme switch');
    assert.strictEqual(enDoc.body.dataset.agyThemesMode, 'light');
    enBtn.dispatchEvent({ type: 'mouseenter', target: enBtn });
    const enTip = enDoc.getElementById('__agy_theme_btn_tooltip__');
    assert.ok(enTip);
    assert.strictEqual(enTip.style.opacity, '1');
    assert.strictEqual(enTip.textContent, 'Theme: Snowfall');
    assert.strictEqual(enTip.style.backgroundColor, '#FFFFFF', 'Light theme snow tooltip should use light popover surface');
    const lightCss = getThemeCss(enDoc);
    assert.ok(
        lightCss.includes('[data-side-panel-focus-scope="true"]:has(> [data-side-panel-body])') &&
        lightCss.includes('.animate-overview-panel:not(.bg-transparent)') &&
        lightCss.includes('backdrop-filter:blur(') &&
        lightCss.includes('backdrop-filter:none!important'),
        'Light theme snow must apply single-layer frosted glass to overview & outer side-panel without inner stacking'
    );

    enWin.__AGY_THEMES_API__.applyTheme('off', { persist: false });
    enBtn.dispatchEvent({ type: 'mouseenter', target: enBtn });
    assert.strictEqual(enTip.textContent, 'Theme: Original');

    enWin.__AGY_THEMES_API__.setLanguage('zh');
    assert.strictEqual(enLabel.textContent, '主题');
    enWin.__AGY_THEMES_API__.setLanguage('en');
    assert.strictEqual(enLabel.textContent, 'Theme');
    enWin.__AGY_THEMES_API__.dispose();
    assert.strictEqual(enDoc.body.hasAttribute('data-agy-theme'), true, 'English dispose() MUST preserve native host data-agy-theme');
});

if (require.main === module) {
    suite.run().then((res) => {
        if (res.failed > 0) process.exit(1);
    });
}

suite.createMiniDom = createMiniDom;
suite.mountAntigravityDomSkeleton = mountAntigravityDomSkeleton;
suite.EXPECTED_THEME_IDS = EXPECTED_THEME_IDS;

module.exports = suite;
