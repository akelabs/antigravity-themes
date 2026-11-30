'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const child_process = require('child_process');
const installer = require('../install-theme-capsule');
const engineSuite = require('./engine-and-coexistence.test');
const {
    sha256Buffer,
    sha256File,
    buildSyntheticAsar,
    readFileFromAsarBuffer,
    createSuite,
    getRepoRoot
} = require('./helpers');

const { createMiniDom, mountAntigravityDomSkeleton, EXPECTED_THEME_IDS } = engineSuite;

const suite = createSuite('Electron Sandbox External Themes & Fingerprint Self-Heal Tests');
const repoRoot = getRepoRoot();
const installerPath = path.join(repoRoot, 'install-theme-capsule.js');
const distPayloadPath = path.join(repoRoot, 'dist', 'theme-capsule-payload.js');

function runInstallerCli(args, envOverrides) {
    return child_process.spawnSync(process.execPath, [installerPath, ...args], {
        encoding: 'utf8',
        env: Object.assign({}, process.env, envOverrides || {}),
        windowsHide: true
    });
}

function extractThemeCapsuleBlock(preloadText) {
    const startIdx = preloadText.indexOf(installer.THEME_CAPSULE_START);
    const endIdx = startIdx >= 0 ? preloadText.indexOf(installer.THEME_CAPSULE_END, startIdx) : -1;
    assert.ok(startIdx >= 0 && endIdx > startIdx, 'Preload must contain AGY_THEME_CAPSULE_START..END block');
    return preloadText.slice(startIdx, endIdx + installer.THEME_CAPSULE_END.length);
}

/**
 * 严格模拟 Electron 20+ 默认 preload 沙箱 (sandbox: true)：
 * - require('fs') / require('path') / require('os') 全部强制抛出 Error('Module not found in sandboxed preload')
 * - 仅提供 electron (webFrame / contextBridge / ipcRenderer)
 * - 执行完毕后在独立 MAIN world DOM 上下文中返回 window/document/localStorage/timers/blockedRequires
 */
async function executeInStrictElectronSandbox(preloadCode, options) {
    const opts = options || {};
    const { win, doc, localStorage } = createMiniDom(opts.hostname || '127.0.0.1');
    const rafQueue = [];
    win.requestAnimationFrame = (cb) => {
        rafQueue.push(cb);
        return rafQueue.length;
    };
    const flushRaf = (rounds) => {
        const max = rounds || 4;
        for (let r = 0; r < max && rafQueue.length > 0; r++) {
            const batch = rafQueue.splice(0);
            for (const cb of batch) cb(Date.now());
        }
    };
    const skeleton = mountAntigravityDomSkeleton(doc, { includePulse: opts.includePulse !== false });
    const mainCtx = vm.createContext(win);

    const executedMainScripts = [];
    const blockedRequires = [];
    const mockElectron = {
        ipcRenderer: {
            invoke(channel, ...args) {
                return Promise.resolve({ channel, args });
            }
        },
        contextBridge: {
            exposeInMainWorld(name, api) {
                win[name] = api;
            }
        },
        webFrame: {
            executeJavaScript(code) {
                executedMainScripts.push(code);
                vm.runInContext(code, mainCtx);
                return Promise.resolve();
            }
        }
    };

    const timers = [];
    const preloadSandbox = {
        electron_1: mockElectron,
        require(mod) {
            if (mod === 'electron') return mockElectron;
            if (mod === 'fs' || mod === 'path' || mod === 'os') {
                blockedRequires.push(mod);
                throw new Error('Module not found in sandboxed preload');
            }
            blockedRequires.push(String(mod));
            throw new Error('Module not found in sandboxed preload');
        },
        process: { pid: process.pid, platform: process.platform },
        Buffer,
        document: { readyState: 'complete', addEventListener() {} },
        window: { addEventListener() {} },
        setTimeout(fn) {
            timers.push(fn);
            return timers.length;
        },
        console: { log() {}, warn() {}, error() {} }
    };

    vm.runInNewContext(preloadCode, preloadSandbox);
    // Flush microtasks for Promise.resolve(wf.executeJavaScript(payload)).then(...)
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));

    return {
        win,
        doc,
        localStorage,
        skeleton,
        timers,
        flushRaf,
        blockedRequires,
        executedMainScripts
    };
}

function writeSampleExternalThemes(themesDir) {
    fs.mkdirSync(themesDir, { recursive: true });

    // 1. Custom JSON theme (inherits starry scene with custom palette)
    fs.writeFileSync(path.join(themesDir, '01-nebula.json'), JSON.stringify({
        id: 'nebula-json',
        name: 'Nebula Drift',
        nameZh: '星云漫游',
        light: false,
        sky: '#080b18',
        floor: '#121833',
        ink: '#c084fc',
        accent: '#a855f7',
        baseScene: 'starry'
    }, null, 2), 'utf8');

    // 2. Custom JS theme (module.exports style with custom createScene renderer)
    fs.writeFileSync(path.join(themesDir, '02-jade-matrix.js'), `
        module.exports = {
            id: 'jade-matrix',
            name: 'Jade Matrix',
            nameZh: '翡翠矩阵',
            light: false,
            sky: '#061512',
            floor: '#0c2922',
            ink: '#34d399',
            accent: '#10b981',
            createScene() {
                return {
                    pal: ['#061512', '#10b981', '#34d399', '#a7f3d0'],
                    f(x, y, t, o) {
                        window.__JADE_SCENE_TICKS__ = (window.__JADE_SCENE_TICKS__ || 0) + 1;
                        o.t = ((x + y) % 8) + 2;
                        o.c = ((x + Math.floor(t)) % 3) + 1;
                    }
                };
            }
        };
    `, 'utf8');

    // 3. Custom JS theme (direct window.__AGY_THEMES_API__.registerTheme call style)
    fs.writeFileSync(path.join(themesDir, '03-solar-pulse.js'), `
        window.__AGY_THEMES_API__.registerTheme({
            id: 'solar-pulse',
            name: 'Solar Pulse',
            nameZh: '日冕脉动',
            light: false,
            sky: '#1a0c06',
            floor: '#2d160b',
            ink: '#fbbf24',
            accent: '#f59e0b',
            createScene() {
                return {
                    pal: ['#1a0c06', '#f59e0b', '#fbbf24', '#fde68a'],
                    f(x, y, t, o) {
                        window.__SOLAR_SCENE_TICKS__ = (window.__SOLAR_SCENE_TICKS__ || 0) + 1;
                        o.t = ((x * 3 + y) % 9) + 1;
                        o.c = ((y + Math.floor(t)) % 3) + 1;
                    }
                };
            }
        });
    `, 'utf8');

    // 4. Noise/invalid files that must be safely skipped without breaking valid themes
    fs.writeFileSync(path.join(themesDir, '.hidden-theme.json'), JSON.stringify({ id: 'should-skip-hidden' }), 'utf8');
    fs.writeFileSync(path.join(themesDir, '90-broken.json'), '{ invalid json', 'utf8');
    fs.writeFileSync(path.join(themesDir, '91-noid.json'), JSON.stringify({ name: 'Missing ID' }), 'utf8');
    fs.writeFileSync(path.join(themesDir, '92-syntax-bad.js'), 'function ( { invalid syntax', 'utf8');
    fs.writeFileSync(path.join(themesDir, '93-readme.txt'), 'not a theme file', 'utf8');
}

suite.test('Strict Electron preload sandbox (fs/path/os throw): static-embedded JSON & JS (CJS + API) themes register & render', async () => {
    assert.strictEqual(fs.existsSync(distPayloadPath), true, 'dist/theme-capsule-payload.js must exist');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-themes-sandbox-e2e-'));
    try {
        const fakeHome = path.join(tmpDir, 'home');
        const themesDir = path.join(tmpDir, 'custom-themes');
        writeSampleExternalThemes(themesDir);

        const origMainJs = '"use strict";\nexports.mainEntry = true;\n';
        const origPreloadJs = [
            '"use strict";',
            'const electron_1 = require("electron");',
            '/* --- ANTIGRAVITY CHINESE LOCALIZATION START --- */',
            'window.__AGY_CN_SANDBOX__ = true;',
            '/* --- ANTIGRAVITY CHINESE LOCALIZATION END --- */',
            '/* === AGY_CONTEXT_CAPSULE_START === */',
            '(function(){ window.__AGY_CTX_SANDBOX__ = true; })();',
            '/* === AGY_CONTEXT_CAPSULE_END === */',
            ''
        ].join('\n');

        const origAsarBuf = buildSyntheticAsar({
            'package.json': JSON.stringify({ name: 'antigravity', version: '2.0.0' }),
            'dist/main.js': origMainJs,
            'dist/preload.js': origPreloadJs,
            'dist/renderer.js': 'console.log("ok");\n'
        });
        const origAsarHash = sha256Buffer(origAsarBuf);
        const asarPath = path.join(tmpDir, 'app.asar');
        fs.writeFileSync(asarPath, origAsarBuf);

        // 1. Inject via CLI with isolated --themes-dir
        const installRes = runInstallerCli(
            ['--asar', asarPath, '--payload', distPayloadPath, '--themes-dir', themesDir, '--worker', '--no-restart'],
            { AGY_THEMES_HOME: fakeHome }
        );
        assert.strictEqual(installRes.status, 0, `Install failed: ${installRes.stdout} ${installRes.stderr}`);
        assert.ok(installRes.stdout.includes('已静态内嵌 3 套外部主题'), `Expected 3 external themes logged, got: ${installRes.stdout}`);

        // Verify dist/main.js untouched
        const patchedBuf = fs.readFileSync(asarPath);
        assert.strictEqual(readFileFromAsarBuffer(patchedBuf, 'dist/main.js').text, origMainJs);

        // 2. Extract full dist/preload.js from patched app.asar and execute in STRICT Electron sandbox
        const extractedPreload = readFileFromAsarBuffer(patchedBuf, 'dist/preload.js').text;
        assert.ok(extractedPreload.includes('AGY_CONTEXT_CAPSULE_START'), 'Context capsule must coexist');
        assert.ok(extractedPreload.includes(installer.EXT_THEMES_SHA_PREFIX), 'Must embed external themes SHA-256 tag');
        assert.ok(extractedPreload.includes(`${installer.EXT_THEMES_COUNT_PREFIX}:3`), 'Must embed external themes count tag');
        assert.ok(extractedPreload.includes(installer.BUNDLE_SHA_PREFIX), 'Must embed combined bundle SHA-256 tag');

        const run = await executeInStrictElectronSandbox(extractedPreload);
        try {
            // Confirm sandbox actually threw when preload attempted require('fs')
            assert.ok(run.blockedRequires.includes('fs'), 'Strict sandbox MUST block require("fs")');
            assert.strictEqual(run.win.__AGY_THEME_CAPSULE_ACTIVE__, true, 'Payload must activate under strict preload sandbox');
            assert.ok(run.win.__AGY_THEME_BRIDGE__ && run.win.__AGY_THEME_BRIDGE__.available === false, 'Bridge must report available=false under sandbox');

            // Verify 8 built-in + 3 external themes (JSON + CJS JS + direct registerTheme JS) all registered!
            const listed = Array.from(run.win.__AGY_THEMES_API__.listThemes());
            const listedIds = listed.map((t) => t.id);
            for (const builtinId of EXPECTED_THEME_IDS) {
                assert.ok(listedIds.includes(builtinId), `Missing built-in theme in sandbox: ${builtinId}`);
            }
            assert.ok(listedIds.includes('nebula-json'), 'External .json theme MUST register in sandbox');
            assert.ok(listedIds.includes('jade-matrix'), 'External module.exports .js theme MUST register in sandbox');
            assert.ok(listedIds.includes('solar-pulse'), 'External direct registerTheme() .js theme MUST register in sandbox');
            assert.strictEqual(listedIds.length, 11, `Expected exact 8 builtin + 3 external = 11 themes, got ${listedIds.length}: ${listedIds.join(',')}`);

            // Retry timers (600ms / 2000ms) must stay strictly idempotent
            for (const fn of run.timers) fn();
            await new Promise((r) => setImmediate(r));
            await new Promise((r) => setImmediate(r));
            assert.strictEqual(Array.from(run.win.__AGY_THEMES_API__.listThemes()).length, 11, 'Retry timers must not duplicate external themes');

            // Verify rendering of all 3 external themes (canvas draw ops + custom createScene execution)
            const findBgCanvas = () => run.doc.querySelector('canvas');

            // (a) Render external JSON theme
            assert.strictEqual(run.win.__AGY_THEMES_API__.applyTheme('nebula-json'), true);
            assert.strictEqual(run.doc.body.dataset.agyThemesActive, 'nebula-json');
            const canvas1 = findBgCanvas();
            assert.ok(canvas1 && canvas1._ctx2d, 'Background canvas must be mounted');
            const opsAfterJson = canvas1._ctx2d.ops.fillRect + canvas1._ctx2d.ops.fillText + canvas1._ctx2d.ops.drawImage;
            assert.ok(opsAfterJson > 0, 'External JSON theme must draw to canvas');

            // (b) Render external CJS JS theme
            assert.strictEqual(run.win.__AGY_THEMES_API__.applyTheme('jade-matrix'), true);
            assert.strictEqual(run.doc.body.dataset.agyThemesActive, 'jade-matrix');
            assert.ok((run.win.__JADE_SCENE_TICKS__ || 0) > 0, 'External CJS JS theme createScene().f must execute during render');

            // (c) Render external direct-API JS theme
            assert.strictEqual(run.win.__AGY_THEMES_API__.applyTheme('solar-pulse'), true);
            assert.strictEqual(run.doc.body.dataset.agyThemesActive, 'solar-pulse');
            assert.ok((run.win.__SOLAR_SCENE_TICKS__ || 0) > 0, 'External direct-API JS theme createScene().f must execute during render');

            // Verify picker UI displays cards for all 3 external themes and renders their thumbnails
            run.win.__AGY_THEMES_API__.openPicker();
            run.flushRaf(6);
            const hostEl = run.doc.body.children.find((el) => el.shadowRoot);
            assert.ok(hostEl && hostEl.shadowRoot, 'Picker Shadow DOM must mount');
            for (const extId of ['nebula-json', 'jade-matrix', 'solar-pulse']) {
                const card = hostEl.shadowRoot.querySelector(`.card[data-theme-id="${extId}"]`);
                assert.ok(card, `Picker must render card for external theme ${extId}`);
                const thumb = card.querySelector('canvas');
                assert.ok(thumb && thumb._ctx2d, `Picker card ${extId} must have thumbnail canvas`);
                const thumbOps = thumb._ctx2d.ops.fillRect + thumb._ctx2d.ops.fillText + thumb._ctx2d.ops.drawImage;
                assert.ok(thumbOps > 0, `Picker card ${extId} thumbnail must draw`);
            }
            run.win.__AGY_THEMES_API__.closePicker(false);

            // Verify sandbox fallback persistence to localStorage works cleanly
            await new Promise((r) => setTimeout(r, 20));
            const stored = JSON.parse(run.localStorage.getItem('agy_themes_prefs_v1'));
            assert.strictEqual(stored.theme, 'solar-pulse', 'Sandbox must persist selected custom theme to localStorage');

            // Verify Pulse coexistence intact
            assert.strictEqual(run.skeleton.footer.contains(run.skeleton.pulseCapsule), true);
        } finally {
            if (run.win.__AGY_THEMES_API__) run.win.__AGY_THEMES_API__.dispose();
        }

        // 3. Lossless uninstall restores exact original ASAR SHA-256
        const unRes = runInstallerCli(
            ['--asar', asarPath, '--uninstall', '--worker', '--no-restart'],
            { AGY_THEMES_HOME: fakeHome }
        );
        assert.strictEqual(unRes.status, 0, `Uninstall failed: ${unRes.stderr}`);
        assert.strictEqual(sha256File(asarPath), origAsarHash, 'Uninstall must restore exact original ASAR SHA-256');
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

suite.test('External theme add/modify/delete/clear & legacy upgrade: --check detects drift, --ensure self-heals, --dry-run & --web-only sync', async () => {
    assert.strictEqual(fs.existsSync(distPayloadPath), true, 'dist/theme-capsule-payload.js must exist');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-themes-fingerprint-'));
    const createdDryRunDirs = [];
    try {
        const fakeHome = path.join(tmpDir, 'home');
        const themesDir = path.join(tmpDir, 'themes');
        fs.mkdirSync(themesDir, { recursive: true });

        const baseAsarBuf = buildSyntheticAsar({
            'dist/main.js': '// main\n',
            'dist/preload.js': '"use strict";\nconst electron_1 = require("electron");\n'
        });
        const asarPath = path.join(tmpDir, 'app.asar');
        fs.writeFileSync(asarPath, baseAsarBuf);

        const cli = (extraArgs) => runInstallerCli(
            ['--asar', asarPath, '--payload', distPayloadPath, '--themes-dir', themesDir, ...extraArgs],
            { AGY_THEMES_HOME: fakeHome }
        );

        // Step 1: Empty themesDir initial install -> --check passes (0 external themes), --ensure skips
        const rInit = cli(['--worker', '--no-restart']);
        assert.strictEqual(rInit.status, 0, rInit.stderr);
        const hashEmpty = sha256File(asarPath);

        const cEmpty = cli(['--check']);
        assert.strictEqual(cEmpty.status, 0, `Check on empty dir should pass: ${cEmpty.stdout}`);
        assert.ok(cEmpty.stdout.includes('[INSTALLED]'));
        assert.ok(cEmpty.stdout.includes('0 套(已同步)'));

        const eEmpty = cli(['--ensure', '--worker', '--no-restart']);
        assert.strictEqual(eEmpty.status, 0);
        assert.ok(eEmpty.stdout.includes('无需重启'));
        assert.strictEqual(sha256File(asarPath), hashEmpty, '--ensure must not rewrite unchanged ASAR');

        // Step 2: Add JSON + JS themes -> --check MUST report OUTDATED (exit 1) -> --ensure refreshes -> --check passes (exit 0)
        const jsonThemePath = path.join(themesDir, '01-nebula.json');
        const jsThemePath = path.join(themesDir, '02-jade.js');
        fs.writeFileSync(jsonThemePath, JSON.stringify({
            id: 'nebula-json',
            name: 'Nebula V1',
            nameZh: '星云一期',
            light: false,
            baseScene: 'starry'
        }), 'utf8');
        fs.writeFileSync(jsThemePath, 'module.exports = { id: "jade-js", name: "Jade V1", light: false, baseScene: "lagoon" };', 'utf8');

        const cAfterAdd = cli(['--check']);
        assert.strictEqual(cAfterAdd.status, 1, `Check after adding external themes MUST fail with exit 1, got: ${cAfterAdd.stdout}`);
        assert.ok(cAfterAdd.stdout.includes('[OUTDATED]'), `Expected [OUTDATED], got: ${cAfterAdd.stdout}`);
        assert.ok(cAfterAdd.stdout.includes('外部主题') && cAfterAdd.stdout.includes('--ensure'), cAfterAdd.stdout);

        const eAfterAdd = cli(['--ensure', '--worker', '--no-restart']);
        assert.strictEqual(eAfterAdd.status, 0, eAfterAdd.stderr);
        assert.ok(eAfterAdd.stdout.includes('外部自定义主题目录变更'), eAfterAdd.stdout);
        const hashAfterAdd = sha256File(asarPath);
        assert.notStrictEqual(hashAfterAdd, hashEmpty);

        const cAfterAddEnsure = cli(['--check']);
        assert.strictEqual(cAfterAddEnsure.status, 0, cAfterAddEnsure.stdout);
        assert.ok(cAfterAddEnsure.stdout.includes('[INSTALLED]') && cAfterAddEnsure.stdout.includes('2 套(已同步)'), cAfterAddEnsure.stdout);

        // Repeat --ensure must skip cleanly
        const eAfterAddRepeat = cli(['--ensure', '--worker', '--no-restart']);
        assert.strictEqual(eAfterAddRepeat.status, 0);
        assert.ok(eAfterAddRepeat.stdout.includes('无需重启'));
        assert.strictEqual(sha256File(asarPath), hashAfterAdd);

        // Step 3: Modify external JSON content in-place -> --check detects drift -> --ensure syncs -> sandbox sees updated name
        fs.writeFileSync(jsonThemePath, JSON.stringify({
            id: 'nebula-json',
            name: 'Nebula V2 Updated',
            nameZh: '星云二期',
            light: false,
            sky: '#0c1022',
            baseScene: 'starry'
        }), 'utf8');

        const cAfterMod = cli(['--check']);
        assert.strictEqual(cAfterMod.status, 1, 'Check after modifying external theme content MUST fail');
        assert.ok(cAfterMod.stdout.includes('[OUTDATED]'), cAfterMod.stdout);

        const eAfterMod = cli(['--ensure', '--worker', '--no-restart']);
        assert.strictEqual(eAfterMod.status, 0);
        assert.strictEqual(cli(['--check']).status, 0);

        const preloadAfterMod = readFileFromAsarBuffer(fs.readFileSync(asarPath), 'dist/preload.js').text;
        const modRun = await executeInStrictElectronSandbox(preloadAfterMod);
        try {
            const neb = Array.from(modRun.win.__AGY_THEMES_API__.listThemes()).find((t) => t.id === 'nebula-json');
            assert.ok(neb, 'Updated external JSON theme must exist in sandbox');
            assert.strictEqual(neb.name, 'Nebula V2 Updated', 'Sandbox must load updated external theme content');
        } finally {
            if (modRun.win.__AGY_THEMES_API__) modRun.win.__AGY_THEMES_API__.dispose();
        }

        // Step 4: Delete one external theme -> --check detects drift -> --ensure syncs -> sandbox confirms removal
        fs.unlinkSync(jsThemePath);
        const cAfterDel = cli(['--check']);
        assert.strictEqual(cAfterDel.status, 1, 'Check after deleting external theme MUST fail');
        assert.ok(cAfterDel.stdout.includes('[OUTDATED]'), cAfterDel.stdout);

        const eAfterDel = cli(['--ensure', '--worker', '--no-restart']);
        assert.strictEqual(eAfterDel.status, 0);
        const cAfterDelEnsure = cli(['--check']);
        assert.strictEqual(cAfterDelEnsure.status, 0);
        assert.ok(cAfterDelEnsure.stdout.includes('1 套(已同步)'), cAfterDelEnsure.stdout);

        const preloadAfterDel = readFileFromAsarBuffer(fs.readFileSync(asarPath), 'dist/preload.js').text;
        const delRun = await executeInStrictElectronSandbox(preloadAfterDel);
        try {
            const ids = Array.from(delRun.win.__AGY_THEMES_API__.listThemes(), (t) => t.id);
            assert.strictEqual(ids.includes('jade-js'), false, 'Deleted external theme must no longer be embedded');
            assert.strictEqual(ids.includes('nebula-json'), true, 'Remaining external theme must still load');
            assert.strictEqual(ids.length, 9);
        } finally {
            if (delRun.win.__AGY_THEMES_API__) delRun.win.__AGY_THEMES_API__.dispose();
        }

        // Step 5: Test --dry-run and --web-only with active --themes-dir
        const rDry = cli(['--dry-run']);
        assert.strictEqual(rDry.status, 0, rDry.stderr);
        assert.ok(rDry.stdout.includes('外部主题: 1 套'), rDry.stdout);
        const dryMatch = rDry.stdout.match(/测试包:\s*([^\r\n]+)/);
        assert.ok(dryMatch && dryMatch[1], 'DryRun should print output test asar path');
        const dryOutAsar = dryMatch[1].trim();
        createdDryRunDirs.push(path.dirname(dryOutAsar));
        const dryStatus = installer.checkAsarStatusFast(dryOutAsar, fs.readFileSync(distPayloadPath, 'utf8'), { themesDir });
        assert.strictEqual(dryStatus.installed, true);
        assert.strictEqual(dryStatus.extThemesMatched, true);
        assert.strictEqual(dryStatus.embeddedExtCount, 1);

        const rWeb = runInstallerCli(
            ['--web-only', '--payload', distPayloadPath, '--themes-dir', themesDir],
            { AGY_THEMES_HOME: fakeHome }
        );
        assert.strictEqual(rWeb.status, 0, rWeb.stderr);
        const webPayloadPath = path.join(fakeHome, '.gemini', 'tools', 'antigravity-themes-web', 'theme-capsule-payload.js');
        const webPayload = fs.readFileSync(webPayloadPath, 'utf8');
        new vm.Script(webPayload);

        // Execute exported web payload on Antigravity web host & verify external theme registered
        const { win: webWin, doc: webDoc } = createMiniDom('antigravity.google');
        webWin.navigator.userAgent = 'Mozilla/5.0 Chrome/134.0';
        mountAntigravityDomSkeleton(webDoc);
        vm.runInNewContext(webPayload, webWin);
        try {
            const webIds = Array.from(webWin.__AGY_THEMES_API__.listThemes(), (t) => t.id);
            assert.strictEqual(webIds.includes('nebula-json'), true, 'Exported web extension payload must register external themes');
        } finally {
            if (webWin.__AGY_THEMES_API__) webWin.__AGY_THEMES_API__.dispose();
        }

        // Excluded Google host (mail.google.com) must still exit silently even with external themes footer
        const { win: mailWin } = createMiniDom('mail.google.com');
        mailWin.navigator.userAgent = 'Mozilla/5.0 Chrome/134.0';
        vm.runInNewContext(webPayload, mailWin);
        assert.strictEqual(Boolean(mailWin.__AGY_THEME_CAPSULE_ACTIVE__), false);

        // Step 6: Clear all external themes -> --check OUTDATED -> --ensure -> clean 8 built-in themes
        fs.unlinkSync(jsonThemePath);
        assert.strictEqual(cli(['--check']).status, 1);
        assert.strictEqual(cli(['--ensure', '--worker', '--no-restart']).status, 0);
        const cCleared = cli(['--check']);
        assert.strictEqual(cCleared.status, 0);
        assert.ok(cCleared.stdout.includes('0 套(已同步)'), cCleared.stdout);

        const preloadCleared = readFileFromAsarBuffer(fs.readFileSync(asarPath), 'dist/preload.js').text;
        const clearedRun = await executeInStrictElectronSandbox(preloadCleared);
        try {
            const ids = Array.from(clearedRun.win.__AGY_THEMES_API__.listThemes(), (t) => t.id);
            assert.deepStrictEqual(ids, EXPECTED_THEME_IDS, 'Cleared themes dir must cleanly revert to 8 built-in themes');
        } finally {
            if (clearedRun.win.__AGY_THEMES_API__) clearedRun.win.__AGY_THEMES_API__.dispose();
        }

        // Step 7: Legacy preload block without AGY_THEME_EXT_SHA256 -> --check OUTDATED -> --ensure upgrades cleanly
        const legacyPayload = fs.readFileSync(distPayloadPath, 'utf8');
        const legacySha = installer.computePayloadSha256(legacyPayload);
        const legacyPreload =
            '"use strict";\n' +
            `\n${installer.THEME_CAPSULE_START}\n` +
            `/* ${installer.HOT_LOADER_TAG.slice(3, -3)} */\n` +
            `/* AGY_THEME_PAYLOAD_VERSION:1.0.0 */\n` +
            `/* ${installer.PAYLOAD_SHA_PREFIX}:${legacySha} */\n` +
            `(function(){ /* legacy block without ext sha */ })();\n` +
            `${installer.THEME_CAPSULE_END}`;
        fs.writeFileSync(asarPath, buildSyntheticAsar({ 'dist/main.js': '// main\n', 'dist/preload.js': legacyPreload }));
        const cLegacy = cli(['--check']);
        assert.strictEqual(cLegacy.status, 1, 'Legacy installation missing AGY_THEME_EXT_SHA256 must report OUTDATED');
        assert.ok(cLegacy.stdout.includes('[OUTDATED]') && cLegacy.stdout.includes('旧版无指纹'), cLegacy.stdout);

        const eLegacy = cli(['--ensure', '--worker', '--no-restart']);
        assert.strictEqual(eLegacy.status, 0);
        assert.strictEqual(cli(['--check']).status, 0, 'After --ensure upgrade, legacy ASAR must pass --check');
    } finally {
        for (const d of createdDryRunDirs) {
            try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) {}
        }
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

suite.test('Real local app.asar temp-copy sandbox E2E: external themes inject, strict sandbox render, --check/--ensure & live app.asar untouched', async () => {
    let realAsarPath = '';
    try {
        realAsarPath = installer.findAsarPath('');
    } catch (e) {
        return { skipped: true, reason: 'No local Antigravity installation detected on this host' };
    }
    assert.strictEqual(fs.existsSync(distPayloadPath), true, 'dist/theme-capsule-payload.js must exist');

    const realStatBefore = fs.statSync(realAsarPath);
    const realHashBefore = sha256File(realAsarPath);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-themes-real-sandbox-'));
    try {
        const fakeHome = path.join(tmpDir, 'home');
        const themesDir = path.join(tmpDir, 'ext-themes');
        const tmpAsarCopy = path.join(tmpDir, 'app.asar');
        fs.copyFileSync(realAsarPath, tmpAsarCopy);
        writeSampleExternalThemes(themesDir);

        const origCopyBuf = fs.readFileSync(tmpAsarCopy);
        const origMain = readFileFromAsarBuffer(origCopyBuf, 'dist/main.js');
        const origMainHash = origMain ? sha256Buffer(origMain.buffer) : '';
        const origCleanPreload = installer.cleanOldThemeCapsuleFromPreload(
            readFileFromAsarBuffer(origCopyBuf, 'dist/preload.js').text
        );

        const cli = (extraArgs) => runInstallerCli(
            ['--asar', tmpAsarCopy, '--payload', distPayloadPath, '--themes-dir', themesDir, ...extraArgs],
            { AGY_THEMES_HOME: fakeHome }
        );

        // 1. Inject into temp copy with 3 external themes
        const rInject = cli(['--worker', '--no-restart']);
        assert.strictEqual(rInject.status, 0, `Temp-copy inject failed: ${rInject.stdout} ${rInject.stderr}`);
        assert.strictEqual(cli(['--check']).status, 0);

        // 2. Extract injected theme capsule snippet from real app.asar copy's dist/preload.js and run in STRICT sandbox
        const patchedCopyBuf = fs.readFileSync(tmpAsarCopy);
        if (origMainHash) {
            assert.strictEqual(
                sha256Buffer(readFileFromAsarBuffer(patchedCopyBuf, 'dist/main.js').buffer),
                origMainHash,
                'dist/main.js in real app.asar copy must remain byte-identical'
            );
        }
        const injectedPreload = readFileFromAsarBuffer(patchedCopyBuf, 'dist/preload.js').text;
        assert.strictEqual(
            installer.cleanOldThemeCapsuleFromPreload(injectedPreload),
            origCleanPreload,
            'Non-theme portion of real dist/preload.js must stay 100% intact'
        );

        const themeBlockOnly = extractThemeCapsuleBlock(injectedPreload);
        const sandboxRun = await executeInStrictElectronSandbox(themeBlockOnly);
        try {
            assert.ok(sandboxRun.blockedRequires.includes('fs'), 'Strict sandbox must block require("fs")');
            const ids = Array.from(sandboxRun.win.__AGY_THEMES_API__.listThemes(), (t) => t.id);
            for (const builtinId of EXPECTED_THEME_IDS) {
                assert.ok(ids.includes(builtinId), `Missing built-in theme: ${builtinId}`);
            }
            assert.ok(ids.includes('nebula-json') && ids.includes('jade-matrix') && ids.includes('solar-pulse'));
            assert.strictEqual(sandboxRun.win.__AGY_THEMES_API__.applyTheme('jade-matrix'), true);
            assert.ok((sandboxRun.win.__JADE_SCENE_TICKS__ || 0) > 0);
            assert.strictEqual(sandboxRun.win.__AGY_THEMES_API__.applyTheme('solar-pulse'), true);
            assert.ok((sandboxRun.win.__SOLAR_SCENE_TICKS__ || 0) > 0);
        } finally {
            if (sandboxRun.win.__AGY_THEMES_API__) sandboxRun.win.__AGY_THEMES_API__.dispose();
        }

        // 3. Delete one external theme -> --check reports OUTDATED -> --ensure syncs -> --check passes
        fs.unlinkSync(path.join(themesDir, '03-solar-pulse.js'));
        assert.strictEqual(cli(['--check']).status, 1);
        assert.strictEqual(cli(['--ensure', '--worker', '--no-restart']).status, 0);
        const cAfterSync = cli(['--check']);
        assert.strictEqual(cAfterSync.status, 0);
        assert.ok(cAfterSync.stdout.includes('2 套(已同步)'), cAfterSync.stdout);

        // 4. Uninstall cleanly from temp copy
        const rUn = runInstallerCli(
            ['--asar', tmpAsarCopy, '--uninstall', '--worker', '--no-restart'],
            { AGY_THEMES_HOME: fakeHome }
        );
        assert.strictEqual(rUn.status, 0, rUn.stderr);
        assert.strictEqual(
            readFileFromAsarBuffer(fs.readFileSync(tmpAsarCopy), 'dist/preload.js').text,
            origCleanPreload,
            'Uninstalled real app.asar copy preload must match original clean preload'
        );

        // 5. Verify LIVE real app.asar on host was 100% UNTOUCHED (size, mtime, SHA-256)
        const realStatAfter = fs.statSync(realAsarPath);
        assert.strictEqual(realStatAfter.size, realStatBefore.size, 'Live app.asar size must be untouched');
        assert.strictEqual(realStatAfter.mtimeMs, realStatBefore.mtimeMs, 'Live app.asar mtime must be untouched');
        assert.strictEqual(sha256File(realAsarPath), realHashBefore, 'Live app.asar SHA-256 must be untouched');
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

if (require.main === module) {
    suite.run().then((res) => {
        if (res.failed > 0) process.exit(1);
    });
}

module.exports = suite;
