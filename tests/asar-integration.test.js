'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const child_process = require('child_process');
const installer = require('../install-theme-capsule');
const {
    sha256Buffer,
    sha256File,
    buildSyntheticAsar,
    readFileFromAsarBuffer,
    createSuite,
    getRepoRoot
} = require('./helpers');

const suite = createSuite('ASAR Integration & Coexistence Tests');
const repoRoot = getRepoRoot();
const installerPath = path.join(repoRoot, 'install-theme-capsule.js');

function runInstallerCli(args, envOverrides) {
    return child_process.spawnSync(process.execPath, [installerPath, ...args], {
        encoding: 'utf8',
        env: Object.assign({}, process.env, envOverrides || {}),
        windowsHide: true
    });
}

suite.test('Synthetic multi-file ASAR: zero main.js touch, coexistence with CN + Pulse, idempotent, lossless uninstall', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-themes-synth-'));
    try {
        const origMainJs = '"use strict";\n// main process entry - must NEVER be touched\nexports.main = 42;\n';
        const origRendererJs = 'console.log("renderer bundle intact");\n';
        const origAssetBin = Buffer.from([0x00, 0x01, 0x02, 0xff, 0xfe, 0xaa, 0x55]);
        const origPreloadJs = [
            '"use strict";',
            'const electron_1 = require("electron");',
            '/* --- ANTIGRAVITY CHINESE LOCALIZATION START --- */',
            'window.__AGY_CN__ = "zh-CN";',
            '/* --- ANTIGRAVITY CHINESE LOCALIZATION END --- */',
            '/* === AGY_CONTEXT_CAPSULE_START === */',
            '/* AGY_HOT_LOADER_V14 */',
            '(function(){ window.__AGY_CTX_CAPSULE_ACTIVE__ = true; })();',
            '/* === AGY_CONTEXT_CAPSULE_END === */',
            ''
        ].join('\n');

        const origAsarBuf = buildSyntheticAsar({
            'package.json': JSON.stringify({ name: 'antigravity', version: '2.0.0' }),
            'dist/main.js': origMainJs,
            'dist/preload.js': origPreloadJs,
            'dist/renderer.js': origRendererJs,
            'assets/data.bin': origAssetBin
        });
        const origHash = sha256Buffer(origAsarBuf);

        const asarPath = path.join(tmpDir, 'app.asar');
        const payloadPath = path.join(tmpDir, 'test-payload.js');
        const fakeHome = path.join(tmpDir, 'home');
        const payloadContent = 'const THEME_CAPSULE_VERSION = "1.0.0";\nwindow.__AGY_THEME_CAPSULE_ACTIVE__ = true;\n' + '/* ' + 'p'.repeat(550) + ' */\n';
        fs.writeFileSync(asarPath, origAsarBuf);
        fs.writeFileSync(payloadPath, payloadContent, 'utf8');

        // 1. Check before install -> exit 1 (MISSING)
        const checkBefore = runInstallerCli(['--asar', asarPath, '--payload', payloadPath, '--check'], { AGY_THEMES_HOME: fakeHome });
        assert.strictEqual(checkBefore.status, 1);
        assert.ok(checkBefore.stdout.includes('[MISSING]'));

        // 2. First install (--worker --no-restart)
        const install1 = runInstallerCli(['--asar', asarPath, '--payload', payloadPath, '--worker', '--no-restart'], { AGY_THEMES_HOME: fakeHome });
        assert.strictEqual(install1.status, 0, `Install failed: ${install1.stderr}`);
        const afterInstall1Buf = fs.readFileSync(asarPath);
        const afterInstall1Hash = sha256Buffer(afterInstall1Buf);
        assert.notStrictEqual(afterInstall1Hash, origHash);

        // Verify all sibling files untouched and offsets shifted properly
        assert.strictEqual(readFileFromAsarBuffer(afterInstall1Buf, 'dist/main.js').text, origMainJs);
        assert.strictEqual(readFileFromAsarBuffer(afterInstall1Buf, 'dist/renderer.js').text, origRendererJs);
        assert.strictEqual(Buffer.compare(readFileFromAsarBuffer(afterInstall1Buf, 'assets/data.bin').buffer, origAssetBin), 0);

        // Verify preload integrity matches actual bytes
        const preloadAfter = readFileFromAsarBuffer(afterInstall1Buf, 'dist/preload.js');
        assert.strictEqual(preloadAfter.entry.integrity.hash, sha256Buffer(preloadAfter.buffer));
        assert.ok(preloadAfter.text.includes('ANTIGRAVITY CHINESE LOCALIZATION START'));
        assert.ok(preloadAfter.text.includes('AGY_CONTEXT_CAPSULE_START'));
        assert.ok(preloadAfter.text.includes(installer.THEME_CAPSULE_START));
        assert.ok(preloadAfter.text.includes(installer.THEME_CAPSULE_END));

        // 3. Check after install -> exit 0, detects coexistence + hot reload + bridge
        const checkAfter = runInstallerCli(['--asar', asarPath, '--payload', payloadPath, '--check'], { AGY_THEMES_HOME: fakeHome });
        assert.strictEqual(checkAfter.status, 0, `Check failed: ${checkAfter.stdout} ${checkAfter.stderr}`);
        assert.ok(checkAfter.stdout.includes('[INSTALLED]'));
        assert.ok(checkAfter.stdout.includes('上下文胶囊'));
        assert.ok(checkAfter.stdout.includes('中文汉化'));

        const statusFast = installer.checkAsarStatusFast(asarPath, payloadContent);
        assert.strictEqual(statusFast.installed, true);
        assert.strictEqual(statusFast.hotReloadCapable, true);
        assert.strictEqual(statusFast.hasBridge, true);
        assert.strictEqual(statusFast.hasContextCapsule, true);
        assert.strictEqual(statusFast.hasChineseLocalization, true);
        assert.strictEqual(statusFast.payloadMatched, true);
        assert.strictEqual(statusFast.embeddedVersion, '1.0.0');

        // 4. --ensure should skip rewriting when already up-to-date
        const ensureRes = runInstallerCli(['--asar', asarPath, '--payload', payloadPath, '--ensure', '--worker', '--no-restart'], { AGY_THEMES_HOME: fakeHome });
        assert.strictEqual(ensureRes.status, 0);
        assert.ok(ensureRes.stdout.includes('无需重启'));
        assert.strictEqual(sha256File(asarPath), afterInstall1Hash);

        // 5. Second install must be 100% idempotent
        const install2 = runInstallerCli(['--asar', asarPath, '--payload', payloadPath, '--worker', '--no-restart'], { AGY_THEMES_HOME: fakeHome });
        assert.strictEqual(install2.status, 0);
        assert.strictEqual(sha256File(asarPath), afterInstall1Hash, 'Second install must produce identical SHA-256');

        // 6. Uninstall must restore exact original SHA-256
        const uninstallRes = runInstallerCli(['--asar', asarPath, '--uninstall', '--worker', '--no-restart'], { AGY_THEMES_HOME: fakeHome });
        assert.strictEqual(uninstallRes.status, 0, `Uninstall failed: ${uninstallRes.stderr}`);
        assert.strictEqual(sha256File(asarPath), origHash, 'Uninstall must restore exact original ASAR SHA-256');

        const checkFinal = runInstallerCli(['--asar', asarPath, '--check'], { AGY_THEMES_HOME: fakeHome });
        assert.strictEqual(checkFinal.status, 1);
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

suite.test('Interleaved coexistence: install Themes -> later install Context Capsule -> uninstall Themes keeps Context Capsule intact', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-themes-interleave-'));
    try {
        const basePreload = '"use strict";\n/* --- ANTIGRAVITY CHINESE LOCALIZATION START --- */\n/* --- ANTIGRAVITY CHINESE LOCALIZATION END --- */\n';
        const baseAsarBuf = buildSyntheticAsar({
            'dist/main.js': '// main\n',
            'dist/preload.js': basePreload,
            'dist/other.js': '// other\n'
        });
        const asarPath = path.join(tmpDir, 'app.asar');
        fs.writeFileSync(asarPath, baseAsarBuf);

        const themePayload = 'const THEME_CAPSULE_VERSION = "1.0.0"; window.__THEME__ = 1;';

        // Step 1: Backup & install Themes first (creates .agy-themes.orig.bak WITHOUT context capsule)
        installer.backupOriginalBundleFiles(asarPath, { uninstall: false });
        const withThemes = installer.patchAsarBufferInMemory(baseAsarBuf, themePayload);
        installer.writeAsarAtomic(asarPath, withThemes);

        // Step 2: Simulate installing Context Capsule AFTER Themes
        const headerSize = withThemes.readUInt32LE(4);
        const jsonSize = withThemes.readUInt32LE(12);
        const headerObj = JSON.parse(withThemes.subarray(16, 16 + jsonSize).toString('utf8'));
        const pEntry = headerObj.files.dist.files['preload.js'];
        const pOld = readFileFromAsarBuffer(withThemes, 'dist/preload.js').text;
        const pulseBlock = '\n/* === AGY_CONTEXT_CAPSULE_START === */\n(function(){ window.__PULSE__ = 1; })();\n/* === AGY_CONTEXT_CAPSULE_END === */\n';
        const withBoth = buildSyntheticAsar({
            'dist/main.js': '// main\n',
            'dist/preload.js': pOld + pulseBlock,
            'dist/other.js': '// other\n'
        });
        installer.writeAsarAtomic(asarPath, withBoth);
        assert.ok(pEntry.size > 0);

        // Step 3: Uninstall Themes — MUST NOT blindly overwrite with old .agy-themes.orig.bak (which lacked Pulse!)
        const prepUninstall = installer.prepareTargetAsarBuffer(asarPath, fs.readFileSync(asarPath), '', { uninstall: true });
        assert.strictEqual(prepUninstall.restoredFromOrigBak, false, 'Must fall back to surgical strip when another plugin was added later');
        installer.writeAsarAtomic(asarPath, prepUninstall.patchedBuf);

        const finalPreload = readFileFromAsarBuffer(fs.readFileSync(asarPath), 'dist/preload.js').text;
        assert.ok(!finalPreload.includes(installer.THEME_CAPSULE_START), 'Theme hook must be removed');
        assert.ok(finalPreload.includes('AGY_CONTEXT_CAPSULE_START'), 'Context capsule added after Themes MUST survive');
        assert.ok(finalPreload.includes('ANTIGRAVITY CHINESE LOCALIZATION START'), 'Chinese localization MUST survive');
        assert.strictEqual(finalPreload, basePreload + pulseBlock);
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

suite.test('CLI --web-only exports Chrome/Edge MV3 extension & Tampermonkey script into isolated AGY_THEMES_HOME', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-themes-cli-web-'));
    try {
        const fakeHome = path.join(tmpDir, 'home');
        const payloadPath = path.join(tmpDir, 'payload.js');
        const payloadContent = 'const THEME_CAPSULE_VERSION = "1.0.0";\nwindow.__WEB_TEST__ = 1;\n';
        fs.writeFileSync(payloadPath, payloadContent, 'utf8');

        const res = runInstallerCli(['--web-only', '--payload', payloadPath], { AGY_THEMES_HOME: fakeHome });
        assert.strictEqual(res.status, 0, `web-only failed: ${res.stderr}`);

        const webDir = path.join(fakeHome, '.gemini', 'tools', 'antigravity-themes-web');
        assert.strictEqual(fs.existsSync(path.join(webDir, 'manifest.json')), true);
        assert.strictEqual(fs.existsSync(path.join(webDir, 'theme-capsule-payload.js')), true);
        assert.strictEqual(fs.existsSync(path.join(webDir, 'antigravity-themes.user.js')), true);
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

suite.test('PowerShell wrapper scripts/install.ps1 E2E (install -> check -> web -> uninstall on isolated temp ASAR)', () => {
    if (process.platform !== 'win32') {
        return { skipped: true, reason: 'Windows-only PowerShell test' };
    }
    const builtPayload = path.join(repoRoot, 'dist', 'theme-capsule-payload.js');
    if (!fs.existsSync(builtPayload)) {
        return { skipped: true, reason: 'dist/theme-capsule-payload.js not built yet' };
    }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-themes-ps1-e2e-'));
    try {
        const fakeHome = path.join(tmpDir, 'home');
        const asarPath = path.join(tmpDir, 'app.asar');
        const origBuf = buildSyntheticAsar({
            'dist/main.js': '// main\n',
            'dist/preload.js': '"use strict";\n/* === AGY_CONTEXT_CAPSULE_START === */\n/* === AGY_CONTEXT_CAPSULE_END === */\n'
        });
        const origHash = sha256Buffer(origBuf);
        fs.writeFileSync(asarPath, origBuf);

        const ps1Path = path.join(repoRoot, 'scripts', 'install.ps1');
        const runPs1 = (extraArgs) => child_process.spawnSync(
            'powershell.exe',
            ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1Path, ...extraArgs],
            {
                encoding: 'utf8',
                env: Object.assign({}, process.env, { AGY_THEMES_HOME: fakeHome }),
                windowsHide: true
            }
        );

        const rInstall = runPs1(['-Action', 'install', '-Offline', '-NoRestart', '-Asar', asarPath]);
        assert.strictEqual(rInstall.status, 0, `install.ps1 install failed: ${rInstall.stdout} ${rInstall.stderr}`);
        assert.strictEqual(fs.existsSync(path.join(fakeHome, '.gemini', 'tools', 'agy-themes')), true, 'Must create custom themes directory');

        const rCheck = runPs1(['-Action', 'check', '-Offline', '-Asar', asarPath]);
        assert.strictEqual(rCheck.status, 0, `install.ps1 check failed: ${rCheck.stdout} ${rCheck.stderr}`);
        assert.ok(rCheck.stdout.includes('[INSTALLED]'));

        const rWeb = runPs1(['-Action', 'web', '-Offline']);
        assert.strictEqual(rWeb.status, 0, `install.ps1 web failed: ${rWeb.stdout} ${rWeb.stderr}`);
        assert.strictEqual(fs.existsSync(path.join(fakeHome, '.gemini', 'tools', 'antigravity-themes-web', 'manifest.json')), true);

        const rUninstall = runPs1(['-Action', 'uninstall', '-Offline', '-NoRestart', '-Asar', asarPath]);
        assert.strictEqual(rUninstall.status, 0, `install.ps1 uninstall failed: ${rUninstall.stdout} ${rUninstall.stderr}`);
        assert.strictEqual(sha256File(asarPath), origHash, 'install.ps1 uninstall must restore original ASAR SHA-256');
        assert.strictEqual(fs.existsSync(path.join(fakeHome, '.gemini', 'tools', 'agy-themes')), true, 'Must preserve user agy-themes directory on clean uninstall');
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

suite.test('Real local app.asar temp-copy end-to-end test (strictly read-only copy, never touches live app)', () => {
    // Locate real app.asar strictly read-only
    let realAsarPath = '';
    try {
        realAsarPath = installer.findAsarPath('');
    } catch (e) {
        return { skipped: true, reason: 'No local Antigravity installation detected on this host' };
    }

    const origStatBefore = fs.statSync(realAsarPath);
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-themes-realcopy-'));
    const fakeHome = path.join(tmpDir, 'home');
    const tmpAsarCopy = path.join(tmpDir, 'app.asar');

    try {
        fs.copyFileSync(realAsarPath, tmpAsarCopy);
        const origCopyHash = sha256File(tmpAsarCopy);
        const origStatus = installer.checkAsarStatusFast(tmpAsarCopy);
        const origBuf = fs.readFileSync(tmpAsarCopy);
        const origMain = readFileFromAsarBuffer(origBuf, 'dist/main.js');
        const origMainHash = origMain ? sha256Buffer(origMain.buffer) : '';
        const origPreloadText = readFileFromAsarBuffer(origBuf, 'dist/preload.js').text;

        // Prefer built dist/theme-capsule-payload.js if present, otherwise use temporary payload
        const builtPayload = path.join(repoRoot, 'dist', 'theme-capsule-payload.js');
        const payloadToUse = fs.existsSync(builtPayload)
            ? builtPayload
            : (() => {
                const p = path.join(tmpDir, 'fallback-payload.js');
                fs.writeFileSync(p, 'const THEME_CAPSULE_VERSION = "1.0.0";\nwindow.__AGY_THEME_CAPSULE_ACTIVE__ = true;\n' + '/* ' + 'z'.repeat(600) + ' */\n', 'utf8');
                return p;
            })();

        // 1. Inject into temp copy (--worker --no-restart)
        const r1 = runInstallerCli(['--asar', tmpAsarCopy, '--payload', payloadToUse, '--worker', '--no-restart'], { AGY_THEMES_HOME: fakeHome });
        assert.strictEqual(r1.status, 0, `Real-copy inject failed: ${r1.stdout} ${r1.stderr}`);

        // 2. Check temp copy
        const rCheck = runInstallerCli(['--asar', tmpAsarCopy, '--payload', payloadToUse, '--check'], { AGY_THEMES_HOME: fakeHome });
        assert.strictEqual(rCheck.status, 0, `Real-copy check failed: ${rCheck.stdout} ${rCheck.stderr}`);
        assert.ok(rCheck.stdout.includes('[INSTALLED]'));

        const after1Buf = fs.readFileSync(tmpAsarCopy);
        const after1Hash = sha256Buffer(after1Buf);
        const after1Status = installer.checkAsarStatusFast(tmpAsarCopy, fs.readFileSync(payloadToUse, 'utf8'));
        assert.strictEqual(after1Status.installed, true);
        assert.strictEqual(after1Status.hotReloadCapable, true);
        assert.strictEqual(after1Status.hasBridge, true);
        assert.strictEqual(after1Status.payloadMatched, true);
        assert.strictEqual(after1Status.hasContextCapsule, origStatus.hasContextCapsule, 'Context capsule presence must be unchanged');
        assert.strictEqual(after1Status.hasChineseLocalization, origStatus.hasChineseLocalization, 'CN localization presence must be unchanged');

        // Verify dist/main.js untouched
        if (origMainHash) {
            const afterMain = readFileFromAsarBuffer(after1Buf, 'dist/main.js');
            assert.strictEqual(sha256Buffer(afterMain.buffer), origMainHash, 'dist/main.js must be byte-identical');
        }

        // Verify original preload content (outside AGY_THEME_CAPSULE) is 100% intact
        const cleanOrigPreload = installer.cleanOldThemeCapsuleFromPreload(origPreloadText);
        const after1PreloadText = readFileFromAsarBuffer(after1Buf, 'dist/preload.js').text;
        assert.strictEqual(
            installer.cleanOldThemeCapsuleFromPreload(after1PreloadText),
            cleanOrigPreload,
            'Original preload bytes (CN + Pulse) must be 100% intact'
        );

        // 3. Second injection must be 100% idempotent
        const r2 = runInstallerCli(['--asar', tmpAsarCopy, '--payload', payloadToUse, '--worker', '--no-restart'], { AGY_THEMES_HOME: fakeHome });
        assert.strictEqual(r2.status, 0);
        assert.strictEqual(sha256File(tmpAsarCopy), after1Hash, 'Second injection on real copy must be idempotent');

        // 4. Uninstall from temp copy -> must strip theme hook cleanly & restore exact original bytes
        const rUn = runInstallerCli(['--asar', tmpAsarCopy, '--uninstall', '--worker', '--no-restart'], { AGY_THEMES_HOME: fakeHome });
        assert.strictEqual(rUn.status, 0, `Real-copy uninstall failed: ${rUn.stdout} ${rUn.stderr}`);

        if (!origStatus.installed) {
            assert.strictEqual(sha256File(tmpAsarCopy), origCopyHash, 'Uninstalled real copy must match original SHA-256 bit-for-bit');
        } else {
            // Host app.asar already had a previous version installed: verify clean strip + full fresh cycle SHA-256 restore
            const strippedPreload = readFileFromAsarBuffer(fs.readFileSync(tmpAsarCopy), 'dist/preload.js').text;
            assert.strictEqual(strippedPreload, cleanOrigPreload, 'Uninstalled preload must match clean original preload');
            const cleanBaselineHash = sha256File(tmpAsarCopy);

            const rFreshInstall = runInstallerCli(['--asar', tmpAsarCopy, '--payload', payloadToUse, '--worker', '--no-restart'], { AGY_THEMES_HOME: fakeHome });
            assert.strictEqual(rFreshInstall.status, 0);
            const rFreshUninstall = runInstallerCli(['--asar', tmpAsarCopy, '--uninstall', '--worker', '--no-restart'], { AGY_THEMES_HOME: fakeHome });
            assert.strictEqual(rFreshUninstall.status, 0);
            assert.strictEqual(sha256File(tmpAsarCopy), cleanBaselineHash, 'Fresh install -> uninstall cycle must restore exact clean baseline SHA-256');
        }

        const rCheckAfterUn = runInstallerCli(['--asar', tmpAsarCopy, '--check'], { AGY_THEMES_HOME: fakeHome });
        assert.strictEqual(rCheckAfterUn.status, 1);

        // Sanity check: live app.asar was NEVER modified
        const origStatAfter = fs.statSync(realAsarPath);
        assert.strictEqual(origStatAfter.mtimeMs, origStatBefore.mtimeMs, 'Live app.asar mtime must remain untouched');
        assert.strictEqual(origStatAfter.size, origStatBefore.size, 'Live app.asar size must remain untouched');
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
