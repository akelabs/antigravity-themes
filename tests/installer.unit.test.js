'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const installer = require('../install-theme-capsule');
const { createSuite } = require('./helpers');

const suite = createSuite('Installer Unit Tests');

suite.test('validateCliArgs accepts all supported flags and rejects bad input', () => {
    const validCases = [
        [],
        ['--help'],
        ['-h'],
        ['--check'],
        ['--ensure', '--worker', '--no-restart'],
        ['--uninstall', '--clean', '--yes'],
        ['--web-only', '--payload', './dist/theme-capsule-payload.js'],
        ['--asar', '/tmp/app.asar', '--worker', '--no-restart'],
        ['--asar=/tmp/app.asar', '--arch=arm64', '--embed-only'],
        ['--install-dir', '/Applications/Antigravity.app', '--arch', 'intel', '--confirm'],
        ['--themes-dir', '/tmp/agy-themes', '--check'],
        ['--themes-dir=/tmp/agy-themes', '--ensure', '--no-restart'],
        ['--dry-run', '--sync']
    ];
    for (const args of validCases) {
        const res = installer.validateCliArgs(args);
        assert.strictEqual(res.ok, true, `Expected valid args: ${JSON.stringify(args)}, got ${res.message}`);
    }

    const invalidCases = [
        ['install'],
        ['--unknown-flag'],
        ['--asar'],
        ['--asar', '--check'],
        ['--asar='],
        ['--payload'],
        ['--themes-dir'],
        ['--themes-dir', '--check'],
        ['--themes-dir='],
        ['--arch', 'sparc'],
        ['--arch=mips'],
        ['--check=true']
    ];
    for (const args of invalidCases) {
        const res = installer.validateCliArgs(args);
        assert.strictEqual(res.ok, false, `Expected invalid args: ${JSON.stringify(args)}`);
        assert.strictEqual(res.exitCode, 2);
    }
});

suite.test('shouldUseDetachedDaemon strictly respects --no-restart, --worker, --sync, --dry-run', () => {
    const vscodeEnv = { VSCODE_PID: '12345', TERM_PROGRAM: 'vscode' };
    assert.strictEqual(installer.shouldUseDetachedDaemon(vscodeEnv, []), true);
    assert.strictEqual(installer.shouldUseDetachedDaemon(vscodeEnv, ['--no-restart']), false);
    assert.strictEqual(installer.shouldUseDetachedDaemon(vscodeEnv, ['--worker']), false);
    assert.strictEqual(installer.shouldUseDetachedDaemon(vscodeEnv, ['--sync']), false);
    assert.strictEqual(installer.shouldUseDetachedDaemon(vscodeEnv, ['--dry-run']), false);
    assert.strictEqual(installer.shouldUseDetachedDaemon({}, ['--schedule']), true);
    assert.strictEqual(installer.shouldUseDetachedDaemon({}, ['--schedule', '--no-restart']), false);
    assert.strictEqual(installer.shouldUseDetachedDaemon({}, []), false);
});

suite.test('macOS arch normalization, Mach-O parsing, compatibility and path filtering', () => {
    assert.strictEqual(installer.normalizeMacArch('arm64'), 'arm64');
    assert.strictEqual(installer.normalizeMacArch('apple'), 'arm64');
    assert.strictEqual(installer.normalizeMacArch('x86_64'), 'intel');
    assert.strictEqual(installer.normalizeMacArch('auto'), 'auto');
    assert.throws(() => installer.normalizeMacArch('riscv'));

    assert.strictEqual(
        installer.detectMachOArchFromFileOutput('/Applications/Antigravity.app/Contents/MacOS/Antigravity: Mach-O 64-bit executable arm64'),
        'arm64'
    );
    assert.strictEqual(
        installer.detectMachOArchFromFileOutput('Mach-O universal binary with 2 architectures: [x86_64] [arm64]'),
        'universal'
    );
    assert.strictEqual(
        installer.detectMachOArchFromFileOutput('Mach-O 64-bit executable x86_64'),
        'intel'
    );

    assert.strictEqual(installer.validateMacArchCompatibility('arm64', false, 'arm64').ok, false);
    assert.strictEqual(installer.validateMacArchCompatibility('arm64', true, 'intel').ok, false);
    assert.strictEqual(installer.validateMacArchCompatibility('intel', true, 'arm64').ok, false);
    assert.deepStrictEqual(installer.validateMacArchCompatibility('auto', true, 'universal'), { ok: true, effectiveArch: 'arm64' });

    assert.strictEqual(installer.isSkippedMacAppBundlePath('/Volumes/Antigravity/Antigravity.app'), true);
    assert.strictEqual(installer.isSkippedMacAppBundlePath('/private/var/folders/x/AppTranslocation/abc/Antigravity.app'), true);
    assert.strictEqual(installer.isSkippedMacAppBundlePath('/Users/alice/.Trash/Antigravity.app'), true);
    assert.strictEqual(installer.isSkippedMacAppBundlePath('/Applications/Antigravity.app'), false);
    assert.strictEqual(installer.isSkippedMacAppBundlePath('/System/Volumes/Data/Applications/Antigravity.app'), false);
});

suite.test('updatePlistAsarIntegrity replaces ElectronAsarIntegrity hash accurately', () => {
    const oldHash = 'a'.repeat(64);
    const newHash = 'b'.repeat(64);
    const plist = `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>ElectronAsarIntegrity</key>
  <dict>
    <key>Resources/app.asar</key>
    <dict>
      <key>algorithm</key>
      <string>SHA256</string>
      <key>hash</key>
      <string>${oldHash}</string>
    </dict>
  </dict>
</dict></plist>`;

    const updated = installer.updatePlistAsarIntegrity(plist, newHash);
    assert.strictEqual(installer.extractPlistAppAsarHash(updated), newHash);
    assert.ok(!updated.includes(oldHash));
    assert.throws(() => installer.updatePlistAsarIntegrity(plist, 'not-a-hash'));
});

suite.test('cleanOldThemeCapsuleFromPreload preserves exact bytes, newlines, Chinese localization & context capsule', () => {
    const payload = 'const THEME_CAPSULE_VERSION = "1.0.0"; window.__AGY_THEME_CAPSULE_ACTIVE__ = true;';
    const snippet = installer.buildThemeCapsuleSnippet(payload);

    // Case 1: no trailing newline, with context capsule + CN localization
    const origNoNl = [
        '"use strict";',
        '/* --- ANTIGRAVITY CHINESE LOCALIZATION START --- */',
        'console.log("cn");',
        '/* --- ANTIGRAVITY CHINESE LOCALIZATION END --- */',
        '/* === AGY_CONTEXT_CAPSULE_START === */',
        'console.log("pulse");',
        '/* === AGY_CONTEXT_CAPSULE_END === */'
    ].join('\n');

    const injected1 = origNoNl + snippet;
    assert.ok(injected1.includes(installer.THEME_CAPSULE_START));
    assert.ok(injected1.includes(installer.THEME_CAPSULE_END));
    assert.ok(injected1.includes('AGY_CONTEXT_CAPSULE_START'));
    assert.strictEqual(installer.cleanOldThemeCapsuleFromPreload(injected1), origNoNl);

    // Case 2: with trailing newline
    const origWithNl = origNoNl + '\n';
    const injected2 = origWithNl + snippet;
    assert.strictEqual(installer.cleanOldThemeCapsuleFromPreload(injected2), origWithNl);

    // Case 3: double inject cleaned cleanly
    const doubleInjected = origWithNl + snippet + snippet;
    assert.strictEqual(installer.cleanOldThemeCapsuleFromPreload(doubleInjected), origWithNl);
});

suite.test('buildThemeCapsuleSnippet compiles cleanly and executes hot-reload, bridge & external themes in sandbox', async () => {
    const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-themes-preload-sim-'));
    try {
        const toolsDir = path.join(tmpHome, '.gemini', 'tools');
        const themesDir = path.join(toolsDir, 'agy-themes');
        fs.mkdirSync(themesDir, { recursive: true });

        // Hot-reload override payload (> 500 bytes)
        const embeddedPayload = '/* embedded */ window.__FROM__ = "embedded";' + ' '.repeat(520);
        const hotPayload = [
            '/* hot */',
            'const THEME_CAPSULE_VERSION = "1.0.0-hot";',
            'window.__FROM__ = "hot-file";',
            'window.__REGISTERED__ = window.__REGISTERED__ || [];',
            'window.__AGY_THEMES_API__ = { registerTheme(def) { window.__REGISTERED__.push(def); } };',
            '/* ' + 'x'.repeat(520) + ' */'
        ].join('\n');
        fs.writeFileSync(path.join(toolsDir, 'theme-capsule-payload.js'), hotPayload, 'utf8');

        // External JSON theme
        fs.writeFileSync(path.join(themesDir, '01-custom-json.json'), JSON.stringify({
            id: 'custom-json',
            name: 'Custom JSON',
            dark: true
        }), 'utf8');

        // External JS theme (module.exports style)
        fs.writeFileSync(path.join(themesDir, '02-custom-cjs.js'), 'module.exports = { id: "custom-cjs", name: "Custom CJS" };', 'utf8');

        // External JS theme (direct API call style)
        fs.writeFileSync(path.join(themesDir, '03-custom-api.js'), 'window.__AGY_THEMES_API__.registerTheme({ id: "custom-api", name: "Custom API" });', 'utf8');

        // Broken JSON & broken JS should not break others
        fs.writeFileSync(path.join(themesDir, '04-broken.json'), '{bad json', 'utf8');
        fs.writeFileSync(path.join(themesDir, '05-broken.js'), 'throw new Error("intentional boom");', 'utf8');
        // Hidden file should be ignored
        fs.writeFileSync(path.join(themesDir, '.hidden.json'), JSON.stringify({ id: 'hidden' }), 'utf8');

        const snippet = installer.buildThemeCapsuleSnippet(embeddedPayload);
        // Must compile cleanly as JS
        new vm.Script(snippet);

        // Simulate MAIN world
        const agentEvents = [];
        const mainWindow = {
            console: { warn: () => {}, log: () => {} },
            CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
            dispatchEvent(ev) { agentEvents.push(ev); return true; }
        };
        mainWindow.window = mainWindow;
        const mainCtx = vm.createContext(mainWindow);

        let exposedBridge = null;
        const executedScripts = [];
        const mockElectron = {
            ipcRenderer: {
                invoke(channel, val) { return Promise.resolve({ channel, val }); }
            },
            contextBridge: {
                exposeInMainWorld(name, api) {
                    if (name === '__AGY_THEME_BRIDGE__') {
                        exposedBridge = api;
                        mainWindow[name] = api;
                    }
                }
            },
            webFrame: {
                executeJavaScript(code) {
                    executedScripts.push(code);
                    vm.runInContext(code, mainCtx);
                    return Promise.resolve();
                }
            }
        };

        const mockOs = Object.assign({}, os, { homedir: () => tmpHome });
        const timers = [];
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
            setTimeout(fn) { timers.push(fn); return timers.length; },
            console
        };

        vm.runInNewContext(snippet, preloadSandbox);
        // Wait microtasks so .then() external theme injection completes
        await new Promise((r) => setImmediate(r));
        await new Promise((r) => setImmediate(r));

        assert.strictEqual(mainWindow.__FROM__, 'hot-file', 'Should load hot payload over embedded payload');
        const regIds = Array.from(mainWindow.__REGISTERED__, (t) => t.id);
        assert.deepStrictEqual(regIds, ['custom-json', 'custom-cjs', 'custom-api'], 'Should register all valid external JSON & JS themes in order');

        // Re-running scheduled inject timers must be idempotent for external themes
        for (const fn of timers) fn();
        await new Promise((r) => setImmediate(r));
        await new Promise((r) => setImmediate(r));
        assert.deepStrictEqual(Array.from(mainWindow.__REGISTERED__, (t) => t.id), ['custom-json', 'custom-cjs', 'custom-api'], 'External themes must not duplicate on retry timers');

        // Test bridge listExternalThemes returns parsed JSON theme definitions
        assert.deepStrictEqual(Array.from(exposedBridge.listExternalThemes(), (t) => t.id), ['custom-json']);

        // Test ipcRenderer agent:update-active-count forwarding into MAIN world
        await mockElectron.ipcRenderer.invoke('agent:update-active-count', 3);
        await new Promise((r) => setImmediate(r));
        assert.strictEqual(agentEvents.length, 1);
        assert.strictEqual(agentEvents[0].type, 'agy-theme:agent-active-count');
        assert.strictEqual(agentEvents[0].detail.count, 3);

        // Test bridge prefs persistence & security validation
        assert.ok(exposedBridge && exposedBridge.available === true);
        assert.strictEqual(exposedBridge.readPrefs(), null);
        assert.strictEqual(exposedBridge.writePrefs({ theme: 'lagoon', intensity: 65, recolor: true }), true);
        assert.deepStrictEqual(JSON.parse(JSON.stringify(exposedBridge.readPrefs())), { theme: 'lagoon', intensity: 65, recolor: true });
        assert.strictEqual(fs.existsSync(path.join(tmpHome, '.gemini', 'config', 'agy-theme-prefs.json')), true);

        // Reject invalid prefs types or oversized payload
        assert.strictEqual(exposedBridge.writePrefs(null), false);
        assert.strictEqual(exposedBridge.writePrefs(['array']), false);
        assert.strictEqual(exposedBridge.writePrefs({ huge: 'a'.repeat(20000) }), false);
        assert.deepStrictEqual(JSON.parse(JSON.stringify(exposedBridge.readPrefs())), { theme: 'lagoon', intensity: 65, recolor: true });

        // Test strict sandbox fallback (require('fs') throws)
        let sandboxBridge = null;
        const mainWin2 = {};
        mainWin2.window = mainWin2;
        const mainCtx2 = vm.createContext(mainWin2);
        const preloadStrictSandbox = {
            electron_1: {
                contextBridge: {
                    exposeInMainWorld(name, api) { sandboxBridge = api; }
                },
                webFrame: {
                    executeJavaScript(code) {
                        vm.runInContext(code, mainCtx2);
                        return Promise.resolve();
                    }
                }
            },
            require() { throw new Error('sandbox blocked node module'); },
            process,
            Buffer,
            document: { readyState: 'complete', addEventListener() {} },
            window: { addEventListener() {} },
            setTimeout() { return 0; },
            console
        };
        vm.runInNewContext(snippet, preloadStrictSandbox);
        await new Promise((r) => setImmediate(r));
        assert.strictEqual(mainWin2.__FROM__, 'embedded', 'Strict sandbox should fall back to embedded payload');
        assert.strictEqual(sandboxBridge.available, false);
        assert.strictEqual(sandboxBridge.readPrefs(), null);
        assert.strictEqual(sandboxBridge.writePrefs({ theme: 'koi' }), false);
        assert.deepStrictEqual(Array.from(sandboxBridge.listExternalThemes()), []);
    } finally {
        fs.rmSync(tmpHome, { recursive: true, force: true });
    }
});

suite.test('exportWebAdapters & cleanLocalThemeArtifacts preserve user themes and prefs', () => {
    const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-themes-web-'));
    try {
        const fakePayload = 'const THEME_CAPSULE_VERSION = "1.0.0"; console.log("theme");';
        const syncRes = installer.syncHotReloadAssets(fakePayload, { realHome: tmpHome });
        assert.strictEqual(syncRes.ok, true);
        assert.strictEqual(fs.existsSync(syncRes.hotPayloadPath), true);
        assert.strictEqual(fs.existsSync(syncRes.themesDir), true);

        // User adds custom theme & prefs
        const userTheme = path.join(syncRes.themesDir, 'my-ocean.json');
        fs.writeFileSync(userTheme, JSON.stringify({ id: 'my-ocean' }), 'utf8');
        const userPrefs = path.join(tmpHome, '.gemini', 'config', 'agy-theme-prefs.json');
        fs.mkdirSync(path.dirname(userPrefs), { recursive: true });
        fs.writeFileSync(userPrefs, JSON.stringify({ theme: 'lagoon' }), 'utf8');

        const webRes = installer.exportWebAdapters(fakePayload, { realHome: tmpHome, strict: true });
        assert.strictEqual(webRes.ok, true);
        assert.strictEqual(webRes.externalThemeCount, 1);
        const manifest = JSON.parse(fs.readFileSync(path.join(webRes.webDir, 'manifest.json'), 'utf8'));
        assert.strictEqual(manifest.manifest_version, 3);
        assert.strictEqual(manifest.content_scripts[0].world, 'MAIN');
        assert.strictEqual(manifest.content_scripts[0].run_at, 'document_start');
        assert.deepStrictEqual(manifest.content_scripts[0].js, ['theme-capsule-payload.js']);

        const extPayloadFile = fs.readFileSync(path.join(webRes.webDir, 'theme-capsule-payload.js'), 'utf8');
        assert.ok(extPayloadFile.includes('my-ocean'), 'Web extension payload must embed external custom theme');

        const userScript = fs.readFileSync(path.join(webRes.webDir, 'antigravity-themes.user.js'), 'utf8');
        assert.ok(userScript.includes('// ==UserScript=='));
        assert.ok(userScript.includes('@grant        none'));
        assert.ok(userScript.includes(fakePayload));
        assert.ok(userScript.includes('my-ocean'), 'Tampermonkey script must embed external custom theme');

        // Clean artifacts must delete web dir & hot payload, but KEEP custom themes & prefs
        const cleaned = installer.cleanLocalThemeArtifacts(tmpHome);
        assert.ok(cleaned.length >= 2);
        assert.strictEqual(fs.existsSync(webRes.webDir), false);
        assert.strictEqual(fs.existsSync(syncRes.hotPayloadPath), false);
        assert.strictEqual(fs.existsSync(userTheme), true, 'Must preserve user custom themes');
        assert.strictEqual(fs.existsSync(userPrefs), true, 'Must preserve user theme prefs');
    } finally {
        fs.rmSync(tmpHome, { recursive: true, force: true });
    }
});

suite.test('scanExternalThemeFiles enforces 64-file cap, 512KB size cap, deterministic sort, safety escaping & non-sandbox dedup', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-themes-scan-'));
    try {
        // 1. Empty / missing dir -> []
        assert.deepStrictEqual(installer.scanExternalThemeFiles(path.join(tmpDir, 'non-existent')), []);

        // 2. Cap & filtering tests
        const capDir = path.join(tmpDir, 'cap-themes');
        fs.mkdirSync(capDir, { recursive: true });
        for (let i = 1; i <= 66; i++) {
            const name = `theme-${String(i).padStart(3, '0')}.json`;
            fs.writeFileSync(path.join(capDir, name), JSON.stringify({ id: `t-${i}`, name: `T${i}` }), 'utf8');
        }
        // Invalid files that must be skipped
        fs.writeFileSync(path.join(capDir, '.hidden.json'), JSON.stringify({ id: 'hidden' }), 'utf8');
        fs.writeFileSync(path.join(capDir, '00-empty.json'), '', 'utf8');
        fs.writeFileSync(path.join(capDir, '00-broken.json'), '{bad', 'utf8');
        fs.writeFileSync(path.join(capDir, '00-noid.json'), JSON.stringify({ name: 'no id' }), 'utf8');
        fs.writeFileSync(path.join(capDir, '00-syntax-bad.js'), 'function ( { broken', 'utf8');
        fs.writeFileSync(path.join(capDir, '00-note.txt'), 'ignored', 'utf8');
        fs.mkdirSync(path.join(capDir, '00-subdir.json'));

        // Exact 512KB + 1 byte file must be skipped
        const oversizedPrefix = '{"id":"oversized","pad":"';
        const oversizedSuffix = '"}';
        const oversizedPad = 'x'.repeat(installer.MAX_EXT_THEME_BYTES - oversizedPrefix.length - oversizedSuffix.length + 1);
        fs.writeFileSync(path.join(capDir, '00-oversized.json'), oversizedPrefix + oversizedPad + oversizedSuffix, 'utf8');

        // Exact 512KB file must be accepted
        const exactPrefix = '{"id":"exact-512k","pad":"';
        const exactSuffix = '"}';
        const exactPad = 'y'.repeat(installer.MAX_EXT_THEME_BYTES - exactPrefix.length - exactSuffix.length);
        const exactContent = exactPrefix + exactPad + exactSuffix;
        assert.strictEqual(Buffer.byteLength(exactContent, 'utf8'), installer.MAX_EXT_THEME_BYTES);
        fs.writeFileSync(path.join(capDir, '00-exact-512k.json'), exactContent, 'utf8');

        const scanned = installer.scanExternalThemeFiles(capDir);
        assert.strictEqual(scanned.length, 64, 'Must cap external themes at 64 files');
        assert.strictEqual(scanned[0].name, '00-exact-512k.json', 'Exact 512KB file must be included and sorted first');
        assert.strictEqual(scanned[1].name, 'theme-001.json');
        assert.strictEqual(scanned[63].name, 'theme-063.json');
        assert.strictEqual(scanned.some((x) => x.name === '00-oversized.json'), false, 'File > 512KB must be skipped');

        // 3. Deterministic combined fingerprint changes on any file/content change
        const basePayload = 'const THEME_CAPSULE_VERSION = "1.0.0"; window.__BASE__ = 1;';
        const shaEmpty = installer.computeExternalThemesSha256([]);
        const shaA = installer.computeExternalThemesSha256([{ name: 'a.json', type: 'json', content: '{"id":"a"}' }]);
        const shaAMod = installer.computeExternalThemesSha256([{ name: 'a.json', type: 'json', content: '{"id":"a","name":"A2"}' }]);
        assert.notStrictEqual(shaEmpty, shaA);
        assert.notStrictEqual(shaA, shaAMod);
        assert.notStrictEqual(
            installer.computeCombinedBundleSha256(basePayload, [{ name: 'a.json', type: 'json', content: '{"id":"a"}' }]),
            installer.computeCombinedBundleSha256(basePayload, [{ name: 'a.json', type: 'json', content: '{"id":"a","name":"A2"}' }])
        );

        // 4. Capsule marker injection safety: external theme containing AGY_THEME_CAPSULE_END must NOT break cleanOldThemeCapsuleFromPreload
        const markerDir = path.join(tmpDir, 'marker-themes');
        fs.mkdirSync(markerDir, { recursive: true });
        fs.writeFileSync(
            path.join(markerDir, 'tricky.js'),
            '/* ' + installer.THEME_CAPSULE_END + ' */\nmodule.exports = { id: "tricky-marker", name: "Tricky" };\n',
            'utf8'
        );
        const origPreload = '"use strict";\nconsole.log("orig");\n';
        const trickySnippet = installer.buildThemeCapsuleSnippet(basePayload, { themesDir: markerDir });
        new vm.Script(trickySnippet);
        assert.strictEqual(
            installer.cleanOldThemeCapsuleFromPreload(origPreload + trickySnippet),
            origPreload,
            'External theme containing end marker must still strip cleanly without truncation'
        );

        // 5. Non-sandbox deduplication: same theme statically embedded AND present on disk must register ONCE
        const dedupHome = path.join(tmpDir, 'dedup-home');
        const dedupThemesDir = path.join(dedupHome, '.gemini', 'tools', 'agy-themes');
        fs.mkdirSync(dedupThemesDir, { recursive: true });
        fs.writeFileSync(path.join(dedupThemesDir, '01-shared.json'), JSON.stringify({ id: 'shared-json', name: 'Shared' }), 'utf8');
        fs.writeFileSync(path.join(dedupThemesDir, '02-shared.js'), 'module.exports = { id: "shared-js", name: "Shared JS" };', 'utf8');

        const mockMainPayload = [
            'const THEME_CAPSULE_VERSION = "1.0.0";',
            'window.__REG_LOG__ = window.__REG_LOG__ || [];',
            'window.__AGY_THEMES_API__ = { registerTheme(def) { window.__REG_LOG__.push(def.id); } };',
            '/* ' + 'm'.repeat(520) + ' */'
        ].join('\n');

        const dedupSnippet = installer.buildThemeCapsuleSnippet(mockMainPayload, { themesDir: dedupThemesDir });
        const mainWin = { console: { warn() {}, log() {} } };
        mainWin.window = mainWin;
        const mainCtx = vm.createContext(mainWin);
        const mockElectron = {
            contextBridge: { exposeInMainWorld(name, api) { mainWin[name] = api; } },
            webFrame: {
                executeJavaScript(code) {
                    vm.runInContext(code, mainCtx);
                    return Promise.resolve();
                }
            }
        };
        const mockOs = Object.assign({}, os, { homedir: () => dedupHome });
        const timers = [];
        vm.runInNewContext(dedupSnippet, {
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
            setTimeout(fn) { timers.push(fn); return timers.length; },
            console
        });
        await new Promise((r) => setImmediate(r));
        await new Promise((r) => setImmediate(r));
        for (const fn of timers) fn();
        await new Promise((r) => setImmediate(r));
        await new Promise((r) => setImmediate(r));

        assert.deepStrictEqual(
            Array.from(mainWin.__REG_LOG__),
            ['shared-json', 'shared-js'],
            'Embedded + runtime fsMod duplicate files must register exactly once'
        );
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

suite.test('Wrapper scripts (install.ps1 / install.sh), LICENSE, THIRD_PARTY_NOTICES & privacy hygiene', () => {
    const repoRoot = path.resolve(__dirname, '..');

    const ps1 = fs.readFileSync(path.join(repoRoot, 'scripts', 'install.ps1'), 'utf8');
    const nonAscii = Array.from(ps1).filter((ch) => ch.charCodeAt(0) > 127);
    assert.strictEqual(nonAscii.length, 0, 'scripts/install.ps1 must stay strictly ASCII-only for PowerShell 5.1');
    assert.ok(ps1.includes('install-theme-capsule.js'));
    assert.ok(ps1.includes('-NoRestart'));
    assert.ok(ps1.includes('-Asar'));

    const sh = fs.readFileSync(path.join(repoRoot, 'scripts', 'install.sh'), 'utf8');
    assert.strictEqual(sh.includes('\r\n'), false, 'scripts/install.sh must use pure LF line endings');
    assert.ok(sh.startsWith('#!/usr/bin/env bash\n'));
    assert.ok(sh.includes('install-theme-capsule.js'));
    assert.ok(sh.includes('--no-restart'));
    assert.ok(sh.includes('--asar'));
    assert.ok(sh.includes('--arch'));

    const licenseTxt = fs.readFileSync(path.join(repoRoot, 'LICENSE'), 'utf8');
    assert.ok(licenseTxt.includes('MIT License'));

    const noticesTxt = fs.readFileSync(path.join(repoRoot, 'THIRD_PARTY_NOTICES.md'), 'utf8');
    assert.ok(noticesTxt.includes('Mix4o445/antigravity-ascii-wallpapers'));
    assert.ok(noticesTxt.includes('Copyright (c) 2026 Mix4o445'));
    assert.ok(noticesTxt.includes('MIT License'));

    // Ensure no personal paths or secrets leaked into installer/config/scripts
    const filesToScan = [
        'install-theme-capsule.js',
        'package.json',
        'LICENSE',
        'THIRD_PARTY_NOTICES.md',
        path.join('scripts', 'install.ps1'),
        path.join('scripts', 'install.sh')
    ];
    for (const rel of filesToScan) {
        const content = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
        assert.strictEqual(/C:\\Users\\[A-Za-z0-9._-]+/i.test(content), false, `Personal Windows user path leaked in ${rel}`);
        assert.strictEqual(/\/Users\/(?!\$u\b)[a-z0-9._-]+\/\.gemini/i.test(content), false, `Personal macOS path leaked in ${rel}`);
        assert.strictEqual(/ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}/.test(content), false, `Potential token leaked in ${rel}`);
    }
});

if (require.main === module) {
    suite.run().then((res) => {
        if (res.failed > 0) process.exit(1);
    });
}

module.exports = suite;
