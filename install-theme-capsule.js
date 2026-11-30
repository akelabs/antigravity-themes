#!/usr/bin/env node
/**
 * Antigravity Themes — 跨平台极速内存级安装器 (v1.0.0)
 * 支持：Windows / macOS (Apple Silicon ARM64 & Intel x86_64) / Linux 桌面客户端 + 全平台浏览器扩展/油猴导出
 * 特点：
 * 1. 零 dist/main.js 侵入、零外部依赖：20ms 级直接在内存中更新 app.asar 的 dist/preload.js。
 * 2. 独立起止标记 (AGY_THEME_CAPSULE_START/END)：与上下文胶囊 (AGY_CONTEXT_CAPSULE) 及中文汉化完全隔离共存，卸载绝不误伤。
 * 3. Electron 沙箱静态内嵌 + 综合指纹自愈：由 Node 端扫描 ~/.gemini/tools/agy-themes/*.{js,json}（最多 64 个、单文件 <= 512KB）
 *    并与主载荷一并静态内嵌进 preload 钩子，零依赖 Electron preload 沙箱 (sandbox: true) 内的 fs；增删改外部主题后运行 --ensure
 *    即可 20ms 内存快刷同步，同时在非沙箱环境保留运行期磁盘热读与 ~/.gemini/config/agy-theme-prefs.json 本地桥兼容。
 * 4. <5ms 极速只读头部巡检与智能自愈 (--check / --ensure)：按文件偏移只读切片，校验主载荷 + 外部主题综合指纹，并报告共存插件状态。
 * 5. 跨平台安全重启：Windows Explorer (IShellWindows SWC_DESKTOP) + WMI 回退；macOS 原子替换 + ElectronAsarIntegrity 同步 + Ad-hoc 重签名 + SIGHUP 守护重启；Linux 支持；支持 --no-restart、--asar 与 --themes-dir 沙箱测试。
 * 6. 网页端同步导出 (--web-only)：生成 Chrome/Edge MV3 (MAIN world) 扩展与 Tampermonkey 油猴脚本（同步内嵌合法外部主题）至 ~/.gemini/tools/antigravity-themes-web/。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const vm = require('vm');
const child_process = require('child_process');

const THEME_CAPSULE_START     = '/* === AGY_THEME_CAPSULE_START === */';
const THEME_CAPSULE_END       = '/* === AGY_THEME_CAPSULE_END === */';
const HOT_LOADER_TAG          = '/* AGY_THEME_HOT_LOADER_V1 */';
const PAYLOAD_SHA_PREFIX      = 'AGY_THEME_PAYLOAD_SHA256';
const EXT_THEMES_SHA_PREFIX   = 'AGY_THEME_EXT_SHA256';
const EXT_THEMES_COUNT_PREFIX = 'AGY_THEME_EXT_COUNT';
const BUNDLE_SHA_PREFIX       = 'AGY_THEME_BUNDLE_SHA256';
const MAX_EXT_THEME_FILES     = 64;
const MAX_EXT_THEME_BYTES     = 524288;
const INSTALLER_VERSION       = '1.0.0';
const WEB_ADAPTER_VERSION     = '1.0.0';
const BACKUP_SUFFIX           = '.agy-themes.orig.bak';
const HOT_PAYLOAD_NAME        = 'theme-capsule-payload.js';
const WEB_DIR_NAME            = 'antigravity-themes-web';
const RESTART_LOG_NAME        = 'theme-capsule-restart.log';

function sleepSync(ms) {
    try {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
    } catch (e) {
        const end = Date.now() + ms;
        while (Date.now() < end) {}
    }
}

/**
 * 解析真实用户家目录：
 * - 若显式设置了环境变量 AGY_THEMES_HOME（用于隔离测试或自定义配置根目录），优先使用；
 * - macOS/Linux 下若通过 sudo 运行，优先返回 SUDO_USER 的真实家目录。
 */
function resolveRealUserHome(options) {
    const opts = options || {};
    const platform = opts.platform || process.platform;
    const env = opts.env || process.env;
    const homedirFn = typeof opts.homedir === 'function' ? opts.homedir : os.homedir;
    const existsFn = typeof opts.existsSync === 'function' ? opts.existsSync : fs.existsSync;

    if (env.AGY_THEMES_HOME && String(env.AGY_THEMES_HOME).trim()) {
        return String(env.AGY_THEMES_HOME).trim();
    }

    const fallbackHome = homedirFn();
    if ((platform === 'darwin' || platform === 'linux') && env.SUDO_USER && env.SUDO_USER !== 'root') {
        const candidate = platform === 'darwin'
            ? path.posix.join('/Users', env.SUDO_USER)
            : path.posix.join('/home', env.SUDO_USER);
        if (existsFn(candidate)) {
            return candidate;
        }
    }
    return fallbackHome;
}

/**
 * 归一化 macOS 目标架构参数：
 * - arm64 / aarch64 / apple -> 'arm64'
 * - intel / x64 / x86_64 -> 'intel'
 * - 空 / 'auto' -> 'auto'
 */
function normalizeMacArch(archArg) {
    if (archArg === undefined || archArg === null) return 'auto';
    const norm = String(archArg).trim().toLowerCase();
    if (!norm || norm === 'auto') return 'auto';
    if (norm === 'arm64' || norm === 'aarch64' || norm === 'apple') return 'arm64';
    if (norm === 'intel' || norm === 'x64' || norm === 'x86_64') return 'intel';
    const err = new Error(
        `[ERROR] 不支持的 --arch 参数值 "${archArg}"，可选值: arm64 | intel | auto。`
    );
    err.exitCode = 2;
    throw err;
}

function detectMachOArchFromFileOutput(fileOutput) {
    const raw = String(fileOutput || '');
    if (!raw.trim()) return 'unknown';
    const machIdx = raw.indexOf('Mach-O');
    const desc = machIdx !== -1 ? raw.slice(machIdx) : raw;
    const lower = desc.toLowerCase();

    const hasArm64 = /\barm64e?\b|\baarch64\b/.test(lower);
    const hasIntel = /\bx86_64\b|\bi386\b/.test(lower);
    if (lower.includes('universal binary') || (hasArm64 && hasIntel)) {
        return 'universal';
    }
    if (hasArm64) return 'arm64';
    if (hasIntel) return 'intel';
    return 'unknown';
}

function validateMacArchCompatibility(requestedArch, hostCanArm64, appBinaryArch) {
    const req = normalizeMacArch(requestedArch);
    const binArch = String(appBinaryArch || 'unknown').toLowerCase();
    const canArm64 = Boolean(hostCanArm64);

    if (req === 'arm64' && !canArm64) {
        return {
            ok: false,
            effectiveArch: 'arm64',
            reason: '[错误] 当前 macOS 宿主机为纯 Intel (x86_64) 架构，无法运行 Apple Silicon (arm64) 模式，请改用 --arch intel。\n' +
                '[Error] Current macOS host is Intel-only (x86_64) and does not support arm64. Please rerun with --arch intel.'
        };
    }

    if (req === 'arm64' && binArch !== 'unknown' && binArch !== 'universal' && binArch !== 'arm64') {
        return {
            ok: false,
            effectiveArch: 'arm64',
            reason: `[错误] 目标客户端为纯 Intel (${binArch}) 架构包，与 --arch arm64 不匹配。请下载 Apple Silicon 版 Antigravity 或改用 --arch intel。\n` +
                `[Error] Target Antigravity.app is Intel-only (${binArch}), which does not match --arch arm64. Please use --arch intel or install the Apple Silicon build.`
        };
    }

    if (req === 'intel' && binArch !== 'unknown' && binArch !== 'universal' && binArch !== 'intel') {
        return {
            ok: false,
            effectiveArch: 'intel',
            reason: `[错误] 目标客户端为纯 Apple Silicon (${binArch}) 架构包，与 --arch intel 不匹配。请下载 Intel 版 Antigravity 或改用 --arch arm64。\n` +
                `[Error] Target Antigravity.app is Apple Silicon-only (${binArch}), which does not match --arch intel. Please use --arch arm64 or install the Intel build.`
        };
    }

    let effectiveArch = req;
    if (req === 'auto') {
        if (binArch === 'arm64' || binArch === 'intel') {
            effectiveArch = binArch;
        } else {
            effectiveArch = canArm64 ? 'arm64' : 'intel';
        }
    }

    return { ok: true, effectiveArch };
}

function detectHostCanArm64(options) {
    const opts = options || {};
    const arch = opts.arch || process.arch;
    const platform = opts.platform || process.platform;
    const execFileSyncFn = typeof opts.execFileSync === 'function' ? opts.execFileSync : child_process.execFileSync;
    if (arch === 'arm64') return true;
    if (platform === 'darwin') {
        try {
            const out = execFileSyncFn('sysctl', ['-n', 'hw.optional.arm64'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
            return out === '1';
        } catch (e) {}
    }
    return false;
}

function detectAppBundleBinaryArch(appBundle, options) {
    if (!appBundle) return 'unknown';
    const opts = options || {};
    const existsFn = typeof opts.existsSync === 'function' ? opts.existsSync : fs.existsSync;
    const execFileSyncFn = typeof opts.execFileSync === 'function' ? opts.execFileSync : child_process.execFileSync;
    const binPath = path.join(appBundle, 'Contents', 'MacOS', 'Antigravity');
    if (!existsFn(binPath)) return 'unknown';
    const fileCmd = existsFn('/usr/bin/file') ? '/usr/bin/file' : 'file';
    try {
        const out = execFileSyncFn(fileCmd, [binPath], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
        return detectMachOArchFromFileOutput(out);
    } catch (e) {
        return 'unknown';
    }
}

function parseArchArg(args) {
    if (!Array.isArray(args)) return { provided: false, raw: '' };
    let provided = false;
    let raw = '';
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (a === '--arch') {
            provided = true;
            if (args[i + 1] !== undefined && !String(args[i + 1]).startsWith('-')) {
                raw = args[i + 1];
                i++;
            } else {
                raw = '__MISSING_VALUE__';
            }
        } else if (typeof a === 'string' && a.startsWith('--arch=')) {
            provided = true;
            raw = a.slice('--arch='.length);
            if (!raw) raw = '__MISSING_VALUE__';
        }
    }
    return { provided, raw };
}

function ensureDarwinPath(envObj, realHome, options) {
    const opts = options || {};
    const targetEnv = envObj || process.env;
    const existsFn = typeof opts.existsSync === 'function' ? opts.existsSync : fs.existsSync;
    const readdirFn = typeof opts.readdirSync === 'function' ? opts.readdirSync : fs.readdirSync;
    const execPath = opts.execPath || process.execPath;
    const home = realHome || resolveRealUserHome(opts);
    let requestedArch = 'auto';
    try {
        requestedArch = normalizeMacArch(opts.arch);
    } catch (e) {
        requestedArch = 'auto';
    }
    const preferIntel = requestedArch === 'intel' || (requestedArch === 'auto' && !detectHostCanArm64(opts));

    const brewPriority = preferIntel
        ? ['/usr/local/bin', '/usr/local/sbin', '/opt/homebrew/bin', '/opt/homebrew/sbin']
        : ['/opt/homebrew/bin', '/opt/homebrew/sbin', '/usr/local/bin', '/usr/local/sbin'];

    const priorityPaths = [
        ...brewPriority,
        '/opt/local/bin',
        path.posix.join(home, '.volta', 'bin'),
        path.posix.join(home, '.asdf', 'shims'),
        path.posix.join(home, '.local', 'share', 'mise', 'shims'),
        path.posix.join(home, '.local', 'bin'),
        path.posix.join(home, '.fnm', 'current', 'bin'),
        path.posix.join(home, '.local', 'share', 'fnm', 'aliases', 'default', 'bin'),
        path.posix.join(home, 'Library', 'Application Support', 'fnm', 'aliases', 'default', 'bin')
    ];

    const nvmVersionsDir = path.posix.join(home, '.nvm', 'versions', 'node');
    if (existsFn(nvmVersionsDir)) {
        try {
            const versions = readdirFn(nvmVersionsDir).slice().sort();
            for (const v of versions) {
                priorityPaths.push(path.posix.join(nvmVersionsDir, v, 'bin'));
            }
        } catch (e) {}
    }

    const systemFallbackPaths = ['/usr/bin', '/bin', '/usr/sbin', '/sbin'];
    const currentPaths = (targetEnv.PATH || '').split(':').filter(Boolean);
    const nodeBinDir = execPath ? path.posix.dirname(execPath.replace(/\\/g, '/')) : '';
    if (nodeBinDir && !currentPaths.includes(nodeBinDir) && existsFn(nodeBinDir)) {
        currentPaths.unshift(nodeBinDir);
    }

    for (let i = priorityPaths.length - 1; i >= 0; i--) {
        const p = priorityPaths[i];
        const existIdx = currentPaths.indexOf(p);
        if (existIdx !== -1 && i < brewPriority.length) {
            currentPaths.splice(existIdx, 1);
            currentPaths.unshift(p);
        } else if (existIdx === -1 && existsFn(p)) {
            currentPaths.unshift(p);
        }
    }

    for (const p of systemFallbackPaths) {
        if (!currentPaths.includes(p) && existsFn(p)) {
            currentPaths.push(p);
        }
    }

    targetEnv.PATH = currentPaths.join(':');
    return targetEnv.PATH;
}

if (process.platform === 'darwin') {
    let bootArch = 'auto';
    try {
        const parsed = parseArchArg(process.argv.slice(2));
        if (parsed.provided && parsed.raw !== '__MISSING_VALUE__') {
            bootArch = normalizeMacArch(parsed.raw);
        }
    } catch (e) {}
    ensureDarwinPath(process.env, resolveRealUserHome(), { arch: bootArch });
}

function restoreRealUserOwnership(targetPath, options) {
    const opts = options || {};
    const platform = opts.platform || process.platform;
    const env = opts.env || process.env;
    const getuidFn = typeof opts.getuid === 'function' ? opts.getuid : (process.getuid ? () => process.getuid() : null);

    if (platform !== 'darwin' && platform !== 'linux') return false;
    if (!getuidFn || getuidFn() !== 0) return false;
    const sudoUser = env.SUDO_USER;
    if (!sudoUser || sudoUser === 'root') return false;
    if (!targetPath || !fs.existsSync(targetPath)) return false;

    let uid = env.SUDO_UID ? Number(env.SUDO_UID) : NaN;
    let gid = env.SUDO_GID ? Number(env.SUDO_GID) : NaN;
    if (!Number.isInteger(uid) || !Number.isInteger(gid)) {
        try {
            uid = Number(child_process.execFileSync('id', ['-u', sudoUser], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim());
            gid = Number(child_process.execFileSync('id', ['-g', sudoUser], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim());
        } catch (e) {}
    }

    if (Number.isInteger(uid) && Number.isInteger(gid)) {
        const chownRecursive = (curPath) => {
            try {
                const st = fs.lstatSync(curPath);
                if (st.isSymbolicLink()) return;
                fs.chownSync(curPath, uid, gid);
                if (st.isDirectory()) {
                    for (const entry of fs.readdirSync(curPath)) {
                        chownRecursive(path.join(curPath, entry));
                    }
                }
            } catch (e) {}
        };
        chownRecursive(targetPath);
        return true;
    }

    try {
        child_process.execFileSync('chown', ['-R', sudoUser, targetPath], { stdio: 'ignore' });
        return true;
    } catch (e) {
        return false;
    }
}

function computeIntegrity(buf) {
    const blockSize = 4 * 1024 * 1024;
    const blocks = [];
    for (let i = 0; i < buf.length; i += blockSize) {
        const chunk = buf.subarray(i, Math.min(i + blockSize, buf.length));
        blocks.push(crypto.createHash('sha256').update(chunk).digest('hex'));
    }
    if (blocks.length === 0) {
        blocks.push(crypto.createHash('sha256').update(Buffer.alloc(0)).digest('hex'));
    }
    return {
        algorithm: 'SHA256',
        hash: crypto.createHash('sha256').update(buf).digest('hex'),
        blockSize,
        blocks
    };
}

function computeAsarHeaderHash(asarBuf) {
    if (!Buffer.isBuffer(asarBuf) || asarBuf.length < 16) {
        throw new Error('无效的 ASAR 缓冲区：长度不足 16 字节');
    }
    if (asarBuf.readUInt32LE(0) !== 4) {
        throw new Error('无效的 ASAR 头部格式');
    }
    const headerStrSize = asarBuf.readUInt32LE(12);
    if (headerStrSize === 0 || 16 + headerStrSize > asarBuf.length) {
        throw new Error(`无效的 ASAR 头部 JSON 长度: ${headerStrSize}`);
    }
    return crypto.createHash('sha256').update(asarBuf.subarray(16, 16 + headerStrSize)).digest('hex');
}

function updatePlistAsarIntegrity(plistContent, headerHash) {
    if (typeof plistContent !== 'string' || !plistContent || !headerHash) {
        return plistContent;
    }
    if (!/^[a-fA-F0-9]{64}$/.test(headerHash)) {
        throw new Error(`无效的 SHA-256 哈希格式: ${headerHash}`);
    }
    const normalizedHash = headerHash.toLowerCase();
    const integrityRegex = /(<key>ElectronAsarIntegrity<\/key>\s*<dict>[\s\S]*?<key>Resources\/app\.asar<\/key>\s*<dict>(?:(?!<\/dict>)[\s\S])*?<key>hash<\/key>\s*<string>)[a-fA-F0-9]{64}(<\/string>)/;
    if (!integrityRegex.test(plistContent)) {
        return plistContent;
    }
    return plistContent.replace(integrityRegex, `$1${normalizedHash}$2`);
}

function extractThemeVersionFromText(rawText) {
    if (typeof rawText !== 'string' || !rawText) return '';
    const tagMatch = rawText.match(/\/\*\s*AGY_THEME_PAYLOAD_VERSION:([0-9A-Za-z._-]+)\s*\*\//);
    if (tagMatch) return tagMatch[1];
    const m = rawText.match(/(?:THEME_CAPSULE_VERSION|AGY_THEMES_VERSION|CAPSULE_VERSION)\s*=\s*\\?['"]([0-9A-Za-z._-]+)\\?['"]/);
    return m ? m[1] : '';
}

function computePayloadSha256(payloadRaw) {
    return crypto.createHash('sha256').update(String(payloadRaw || ''), 'utf8').digest('hex');
}

/**
 * 解析外部自定义主题目录：
 * 优先级：options.themesDir > env.AGY_THEMES_DIR > <realHome>/.gemini/tools/agy-themes
 */
function resolveExternalThemesDir(options) {
    const opts = options || {};
    const env = opts.env || process.env;
    if (opts.themesDir && String(opts.themesDir).trim()) {
        return path.resolve(String(opts.themesDir).trim());
    }
    if (env && env.AGY_THEMES_DIR && String(env.AGY_THEMES_DIR).trim()) {
        return path.resolve(String(env.AGY_THEMES_DIR).trim());
    }
    const realHome = opts.realHome || resolveRealUserHome(opts);
    return path.join(realHome, '.gemini', 'tools', 'agy-themes');
}

/**
 * 在 Node 端扫描外部自定义主题目录 (*.js / *.json)：
 * - 最多 64 个有效文件，单文件 <= 512KB，按文件名确定性排序；
 * - 跳过隐藏文件、空文件、超大文件、非法 JSON（或缺少 id 字段）及语法损坏的 JS 文件。
 */
function scanExternalThemeFiles(themesDirOrOptions) {
    const dir = typeof themesDirOrOptions === 'string'
        ? path.resolve(themesDirOrOptions)
        : resolveExternalThemesDir(themesDirOrOptions);
    if (!dir) return [];
    try {
        if (!fs.existsSync(dir)) return [];
        const dirStat = fs.statSync(dir);
        if (!dirStat.isDirectory()) return [];
        const entries = fs.readdirSync(dir).sort((a, b) => (a < b ? -1 : (a > b ? 1 : 0)));
        const list = [];
        for (const fname of entries) {
            if (list.length >= MAX_EXT_THEME_FILES) break;
            if (!fname || fname.startsWith('.')) continue;
            const lower = fname.toLowerCase();
            if (!lower.endsWith('.js') && !lower.endsWith('.json')) continue;
            const full = path.join(dir, fname);
            try {
                const st = fs.statSync(full);
                if (!st.isFile() || st.size === 0 || st.size > MAX_EXT_THEME_BYTES) continue;
                const content = fs.readFileSync(full, 'utf8');
                if (!content) continue;
                const isJson = lower.endsWith('.json');
                if (isJson) {
                    const parsed = JSON.parse(content);
                    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue;
                    if (typeof parsed.id !== 'string' || !parsed.id.trim()) continue;
                } else {
                    // 仅编译校验语法，绝不执行外部代码
                    new vm.Script(`(function(module, exports){\n${content}\n})`);
                }
                list.push({
                    name: fname,
                    type: isJson ? 'json' : 'js',
                    size: st.size,
                    sha256: computePayloadSha256(content),
                    content
                });
            } catch (eItem) {}
        }
        return list;
    } catch (eDir) {
        return [];
    }
}

function normalizeExternalThemesList(rawList) {
    if (!Array.isArray(rawList)) return [];
    const normalized = [];
    for (const item of rawList) {
        if (!item || typeof item !== 'object') continue;
        const name = typeof item.name === 'string' ? item.name.trim() : '';
        const content = typeof item.content === 'string' ? item.content : '';
        if (!name || !content) continue;
        const byteLen = Buffer.byteLength(content, 'utf8');
        if (byteLen === 0 || byteLen > MAX_EXT_THEME_BYTES) continue;
        const lower = name.toLowerCase();
        const type = item.type === 'json' || item.type === 'js'
            ? item.type
            : (lower.endsWith('.json') ? 'json' : 'js');
        if (type === 'json') {
            try {
                const parsed = JSON.parse(content);
                if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue;
                if (typeof parsed.id !== 'string' || !parsed.id.trim()) continue;
            } catch (e) {
                continue;
            }
        } else {
            try {
                new vm.Script(`(function(module, exports){\n${content}\n})`);
            } catch (e) {
                continue;
            }
        }
        normalized.push({
            name,
            type,
            size: byteLen,
            sha256: computePayloadSha256(content),
            content
        });
    }
    normalized.sort((a, b) => (a.name < b.name ? -1 : (a.name > b.name ? 1 : 0)));
    return normalized.slice(0, MAX_EXT_THEME_FILES);
}

function resolveExternalThemesFromOptions(options) {
    const opts = options || {};
    if (Array.isArray(opts.externalThemes)) {
        return {
            provided: true,
            themes: normalizeExternalThemesList(opts.externalThemes),
            themesDir: opts.themesDir ? path.resolve(String(opts.themesDir)) : ''
        };
    }
    const env = opts.env || process.env;
    if (
        opts.themesDir ||
        opts.realHome ||
        opts.includeExternalThemes === true ||
        opts.checkExternalThemes === true ||
        (env && env.AGY_THEMES_DIR && String(env.AGY_THEMES_DIR).trim())
    ) {
        const themesDir = resolveExternalThemesDir(opts);
        return {
            provided: true,
            themes: scanExternalThemeFiles(themesDir),
            themesDir
        };
    }
    return { provided: false, themes: [], themesDir: '' };
}

/**
 * 计算外部自定义主题集合的确定性 SHA-256 指纹（按文件名排序，覆盖文件名、类型与完整内容）。
 */
function computeExternalThemesSha256(externalThemes) {
    const list = normalizeExternalThemesList(externalThemes);
    const hash = crypto.createHash('sha256');
    hash.update('AGY_EXT_THEMES_V1\0');
    hash.update(String(list.length));
    hash.update('\0');
    for (const item of list) {
        hash.update(item.name, 'utf8');
        hash.update('\0');
        hash.update(item.type, 'utf8');
        hash.update('\0');
        hash.update(String(Buffer.byteLength(item.content, 'utf8')));
        hash.update('\0');
        hash.update(item.content, 'utf8');
        hash.update('\0');
    }
    return hash.digest('hex');
}

/**
 * 计算综合指纹：主 payload 内容 + 全部静态内嵌外部主题（文件名、类型与完整内容）。
 */
function computeCombinedBundleSha256(payloadRaw, externalThemes) {
    const pSha = computePayloadSha256(payloadRaw);
    const eSha = computeExternalThemesSha256(externalThemes);
    return crypto.createHash('sha256').update(`${pSha}:${eSha}`, 'utf8').digest('hex');
}

/**
 * 安全序列化 JS 字面量以写入 preload.js，避免外部主题文本中意外包含起止标记破坏块边界或含非法行分隔符。
 */
function safeSerializeForPreload(value) {
    return JSON.stringify(value)
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029')
        .replace(/AGY_THEME_CAPSULE_START/g, '\\u0041GY_THEME_CAPSULE_START')
        .replace(/AGY_THEME_CAPSULE_END/g, '\\u0041GY_THEME_CAPSULE_END');
}

/**
 * 构建网页端（Chrome/Edge MV3 扩展 & Tampermonkey 油猴脚本）末尾附加的外部自定义主题注册段。
 * 当没有合法外部主题时返回空字符串，保持纯内置载荷 100% 字节一致。
 */
function buildWebExternalThemesFooter(externalThemes) {
    const list = normalizeExternalThemesList(externalThemes);
    if (list.length === 0) return '';
    const blocks = [];
    for (const item of list) {
        const key = `${item.name}:${item.sha256.slice(0, 16)}`;
        if (item.type === 'json') {
            const parsed = JSON.parse(item.content);
            blocks.push(
                `(function(){try{var r=window.__AGY_EXT_THEMES_LOADED__||(window.__AGY_EXT_THEMES_LOADED__=Object.create(null));` +
                `if(r[${JSON.stringify(key)}])return;var api=window.__AGY_THEMES_API__;` +
                `if(api&&typeof api.registerTheme==="function"){api.registerTheme(${JSON.stringify(parsed)});r[${JSON.stringify(key)}]=1;}` +
                `}catch(e){console.warn("[agy-themes] external json error:",${JSON.stringify(item.name)},e);}})();`
            );
        } else {
            blocks.push(
                `(function(){try{var r=window.__AGY_EXT_THEMES_LOADED__||(window.__AGY_EXT_THEMES_LOADED__=Object.create(null));` +
                `if(r[${JSON.stringify(key)}])return;var api=window.__AGY_THEMES_API__;` +
                `if(!api||typeof api.registerTheme!=="function")return;` +
                `var module={exports:{}};var exports=module.exports;r[${JSON.stringify(key)}]=1;\n` +
                `${item.content}\n;` +
                `var exp=module.exports;if(exp&&typeof exp==="object"&&!Array.isArray(exp)){var def=exp.default||exp.theme||exp;if(def&&def.id)api.registerTheme(def);}` +
                `}catch(e){console.warn("[agy-themes] external theme error:",${JSON.stringify(item.name)},e);}})();`
            );
        }
    }
    return `\n/* === AGY_THEME_WEB_EXTERNAL_THEMES_START (${list.length}) === */\n${blocks.join('\n')}\n/* === AGY_THEME_WEB_EXTERNAL_THEMES_END === */\n`;
}

/**
 * 构建注入到 dist/preload.js 末尾的主题胶囊钩子代码：
 * - 固定以 `\n/* === AGY_THEME_CAPSULE_START === *\/` 开头、以 `/* === AGY_THEME_CAPSULE_END === *\/` 结尾，
 *   便于剥离时 100% 字节级精确还原原始 preload.js（含末尾换行符与已有上下文胶囊/汉化）。
 * - 由 Node 端扫描 ~/.gemini/tools/agy-themes/*.{js,json} 并将全部合法外部主题静态打包内嵌进 preload 片段，
 *   在 Electron 20+ 默认 preload 沙箱 (sandbox: true，禁止 require('fs')) 下依然零依赖完整注册；
 *   并记录主载荷 + 外部主题综合 SHA-256 指纹，增删改外部主题后运行 --ensure 即可 20ms 快刷同步。
 * - 非沙箱环境下保留运行期 fsMod 兼容读取（按文件名与内容指纹去重，绝不重复注册）及本地桥 __AGY_THEME_BRIDGE__。
 */
function buildThemeCapsuleSnippet(payloadRaw, options) {
    const opts = options || {};
    const embedOnly = Boolean(opts.embedOnly);
    const resolvedExt = resolveExternalThemesFromOptions(opts);
    const externalThemes = resolvedExt.themes;
    const embeddedExtList = externalThemes.map((item) => ({
        name: item.name,
        type: item.type,
        content: item.content
    }));

    const payloadSha = computePayloadSha256(payloadRaw);
    const extSha = computeExternalThemesSha256(externalThemes);
    const bundleSha = computeCombinedBundleSha256(payloadRaw, externalThemes);

    const payloadShaTag = `/* ${PAYLOAD_SHA_PREFIX}:${payloadSha} */`;
    const extShaTag = `/* ${EXT_THEMES_SHA_PREFIX}:${extSha} */`;
    const extCountTag = `/* ${EXT_THEMES_COUNT_PREFIX}:${externalThemes.length} */`;
    const bundleShaTag = `/* ${BUNDLE_SHA_PREFIX}:${bundleSha} */`;
    const payloadVer = extractThemeVersionFromText(payloadRaw);
    const payloadVerTag = payloadVer ? `/* AGY_THEME_PAYLOAD_VERSION:${payloadVer} */\n        ` : '';
    const fingerprintBlock =
        `${payloadVerTag}${payloadShaTag}\n` +
        `        ${extShaTag}\n` +
        `        ${extCountTag}\n` +
        `        ${bundleShaTag}\n`;

    const serializedPayload = safeSerializeForPreload(String(payloadRaw || ''));
    const serializedExtThemes = safeSerializeForPreload(embeddedExtList);

    const loaderBody = embedOnly
        ? `        ${fingerprintBlock}` +
          `        const payload = ${serializedPayload};\n`
        : `        ${HOT_LOADER_TAG}\n` +
          `        ${fingerprintBlock}` +
          `        let payload = ${serializedPayload};\n` +
          `        if (fsMod && hotPayloadPath) {\n` +
          `            try {\n` +
          `                if (fsMod.existsSync(hotPayloadPath)) {\n` +
          `                    const hotRaw = fsMod.readFileSync(hotPayloadPath, 'utf8');\n` +
          `                    if (hotRaw && hotRaw.length > 500) payload = hotRaw;\n` +
          `                }\n` +
          `            } catch (eHot) {}\n` +
          `        }\n`;

    return `\n${THEME_CAPSULE_START}\n(function() {\n` +
        `    try {\n` +
        `        const electronMod = (typeof electron_1 !== 'undefined') ? electron_1 : require('electron');\n` +
        `        const wf = electronMod && electronMod.webFrame;\n` +
        `        const cb = electronMod && electronMod.contextBridge;\n` +
        `        const ipc = electronMod && electronMod.ipcRenderer;\n` +
        `        try {\n` +
        `            if (ipc && typeof ipc.invoke === 'function' && !ipc.__AGY_THEME_IPC_HOOKED__) {\n` +
        `                const origInvoke = ipc.invoke;\n` +
        `                ipc.invoke = function(channel, ...args) {\n` +
        `                    if (channel === 'agent:update-active-count' && wf && wf.executeJavaScript) {\n` +
        `                        const n = Number(args[0]);\n` +
        `                        if (Number.isFinite(n) && n >= 0) {\n` +
        `                            try { void Promise.resolve(wf.executeJavaScript('try{window.dispatchEvent(new CustomEvent("agy-theme:agent-active-count",{detail:{count:' + Math.floor(n) + '}}));}catch(e){}')).catch(() => {}); } catch (eEv) {}\n` +
        `                        }\n` +
        `                    }\n` +
        `                    return origInvoke.apply(this, arguments);\n` +
        `                };\n` +
        `                ipc.__AGY_THEME_IPC_HOOKED__ = true;\n` +
        `            }\n` +
        `        } catch (eIpc) {}\n` +
        `        let fsMod = null, pathMod = null, osMod = null;\n` +
        `        try {\n` +
        `            fsMod = require('fs');\n` +
        `            pathMod = require('path');\n` +
        `            osMod = require('os');\n` +
        `        } catch (eNode) {}\n` +
        `        const homeDir = osMod ? osMod.homedir() : '';\n` +
        `        const prefsPath = (pathMod && homeDir) ? pathMod.join(homeDir, '.gemini', 'config', 'agy-theme-prefs.json') : '';\n` +
        `        const themesDir = (pathMod && homeDir) ? pathMod.join(homeDir, '.gemini', 'tools', 'agy-themes') : '';\n` +
        `        const hotPayloadPath = (pathMod && homeDir) ? pathMod.join(homeDir, '.gemini', 'tools', ${JSON.stringify(HOT_PAYLOAD_NAME)}) : '';\n` +
        `        const MAX_PREFS_BYTES = 16384;\n` +
        `        const MAX_EXT_THEME_FILES = ${MAX_EXT_THEME_FILES};\n` +
        `        const MAX_EXT_THEME_BYTES = ${MAX_EXT_THEME_BYTES};\n` +
        `        const EMBED_ONLY_MODE = ${embedOnly ? 'true' : 'false'};\n` +
        `        const EMBEDDED_EXT_THEMES = ${serializedExtThemes};\n` +
        `        const hashText = (str) => {\n` +
        `            const s = String(str || '');\n` +
        `            let h1 = 0xdeadbeef, h2 = 0x41c6ce57;\n` +
        `            for (let i = 0; i < s.length; i++) {\n` +
        `                const ch = s.charCodeAt(i);\n` +
        `                h1 = Math.imul(h1 ^ ch, 2654435761);\n` +
        `                h2 = Math.imul(h2 ^ ch, 1597334677);\n` +
        `            }\n` +
        `            h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);\n` +
        `            h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);\n` +
        `            return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);\n` +
        `        };\n` +
        `        const readPrefs = () => {\n` +
        `            if (!fsMod || !prefsPath) return null;\n` +
        `            try {\n` +
        `                if (!fsMod.existsSync(prefsPath)) return null;\n` +
        `                const raw = fsMod.readFileSync(prefsPath, 'utf8');\n` +
        `                if (!raw || raw.length > MAX_PREFS_BYTES) return null;\n` +
        `                const parsed = JSON.parse(raw);\n` +
        `                return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : null;\n` +
        `            } catch (e) { return null; }\n` +
        `        };\n` +
        `        const writePrefs = (prefs) => {\n` +
        `            if (!fsMod || !pathMod || !prefsPath) return false;\n` +
        `            try {\n` +
        `                if (!prefs || typeof prefs !== 'object' || Array.isArray(prefs)) return false;\n` +
        `                const serialized = JSON.stringify(prefs, null, 2);\n` +
        `                if (!serialized || Buffer.byteLength(serialized, 'utf8') > MAX_PREFS_BYTES) return false;\n` +
        `                fsMod.mkdirSync(pathMod.dirname(prefsPath), { recursive: true });\n` +
        `                const tmp = prefsPath + '.' + process.pid + '.' + Date.now() + '.tmp';\n` +
        `                try {\n` +
        `                    fsMod.writeFileSync(tmp, serialized, 'utf8');\n` +
        `                    fsMod.renameSync(tmp, prefsPath);\n` +
        `                } catch (eRen) {\n` +
        `                    try { if (fsMod.existsSync(tmp)) fsMod.unlinkSync(tmp); } catch (eUnl) {}\n` +
        `                    fsMod.writeFileSync(prefsPath, serialized, 'utf8');\n` +
        `                }\n` +
        `                return true;\n` +
        `            } catch (e) { return false; }\n` +
        `        };\n` +
        `        const listExternalThemeFiles = () => {\n` +
        `            if (EMBED_ONLY_MODE || !fsMod || !pathMod || !themesDir) return [];\n` +
        `            try {\n` +
        `                if (!fsMod.existsSync(themesDir)) return [];\n` +
        `                const entries = fsMod.readdirSync(themesDir).sort();\n` +
        `                const list = [];\n` +
        `                for (const fname of entries) {\n` +
        `                    if (list.length >= MAX_EXT_THEME_FILES) break;\n` +
        `                    if (!fname || fname.startsWith('.')) continue;\n` +
        `                    const lower = fname.toLowerCase();\n` +
        `                    if (!lower.endsWith('.js') && !lower.endsWith('.json')) continue;\n` +
        `                    const full = pathMod.join(themesDir, fname);\n` +
        `                    try {\n` +
        `                        const st = fsMod.statSync(full);\n` +
        `                        if (!st.isFile() || st.size === 0 || st.size > MAX_EXT_THEME_BYTES) continue;\n` +
        `                        const content = fsMod.readFileSync(full, 'utf8');\n` +
        `                        list.push({ name: fname, type: lower.endsWith('.json') ? 'json' : 'js', size: st.size, mtimeMs: Math.floor(st.mtimeMs || 0), content });\n` +
        `                    } catch (eItem) {}\n` +
        `                }\n` +
        `                return list;\n` +
        `            } catch (eDir) { return []; }\n` +
        `        };\n` +
        `        const getMergedExternalThemeFiles = () => {\n` +
        `            const byName = Object.create(null);\n` +
        `            const order = [];\n` +
        `            if (Array.isArray(EMBEDDED_EXT_THEMES)) {\n` +
        `                for (const item of EMBEDDED_EXT_THEMES) {\n` +
        `                    if (!item || !item.name || typeof item.content !== 'string') continue;\n` +
        `                    byName[item.name] = {\n` +
        `                        name: item.name,\n` +
        `                        type: item.type === 'json' ? 'json' : 'js',\n` +
        `                        content: item.content,\n` +
        `                        key: item.name + ':' + item.content.length + ':' + hashText(item.content)\n` +
        `                    };\n` +
        `                    order.push(item.name);\n` +
        `                }\n` +
        `            }\n` +
        `            const runtimeItems = listExternalThemeFiles();\n` +
        `            for (const item of runtimeItems) {\n` +
        `                if (!item || !item.name || typeof item.content !== 'string') continue;\n` +
        `                if (!Object.prototype.hasOwnProperty.call(byName, item.name)) order.push(item.name);\n` +
        `                byName[item.name] = {\n` +
        `                    name: item.name,\n` +
        `                    type: item.type === 'json' ? 'json' : 'js',\n` +
        `                    content: item.content,\n` +
        `                    key: item.name + ':' + item.content.length + ':' + hashText(item.content)\n` +
        `                };\n` +
        `            }\n` +
        `            order.sort();\n` +
        `            const merged = [];\n` +
        `            for (const name of order) {\n` +
        `                if (merged.length >= MAX_EXT_THEME_FILES) break;\n` +
        `                merged.push(byName[name]);\n` +
        `            }\n` +
        `            return merged;\n` +
        `        };\n` +
        `        const listExternalThemes = () => {\n` +
        `            const files = getMergedExternalThemeFiles();\n` +
        `            const defs = [];\n` +
        `            for (const item of files) {\n` +
        `                if (item.type !== 'json') continue;\n` +
        `                try {\n` +
        `                    const parsed = JSON.parse(item.content);\n` +
        `                    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.id) {\n` +
        `                        defs.push(parsed);\n` +
        `                    }\n` +
        `                } catch (eJson) {}\n` +
        `            }\n` +
        `            return defs;\n` +
        `        };\n` +
        `        const bridgeApi = {\n` +
        `            version: 1,\n` +
        `            available: Boolean(fsMod && pathMod && osMod),\n` +
        `            readPrefs,\n` +
        `            writePrefs,\n` +
        `            getPrefs: readPrefs,\n` +
        `            savePrefs: writePrefs,\n` +
        `            listExternalThemes,\n` +
        `            getPaths: () => ({ prefsPath, themesDir, hotPayloadPath })\n` +
        `        };\n` +
        `        try {\n` +
        `            if (cb && typeof cb.exposeInMainWorld === 'function') {\n` +
        `                cb.exposeInMainWorld('__AGY_THEME_BRIDGE__', bridgeApi);\n` +
        `            } else if (typeof window !== 'undefined') {\n` +
        `                window.__AGY_THEME_BRIDGE__ = bridgeApi;\n` +
        `            }\n` +
        `        } catch (eBridge) {\n` +
        `            try { if (typeof window !== 'undefined' && !window.__AGY_THEME_BRIDGE__) window.__AGY_THEME_BRIDGE__ = bridgeApi; } catch (eB2) {}\n` +
        `        }\n` +
        loaderBody +
        `        const buildExternalThemeSnippets = () => {\n` +
        `            const items = getMergedExternalThemeFiles();\n` +
        `            const out = [];\n` +
        `            for (const item of items) {\n` +
        `                const key = item.key;\n` +
        `                if (item.type === 'json') {\n` +
        `                    try {\n` +
        `                        const parsed = JSON.parse(item.content);\n` +
        `                        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {\n` +
        `                            out.push('(function(){try{var r=window.__AGY_EXT_THEMES_LOADED__||(window.__AGY_EXT_THEMES_LOADED__=Object.create(null));if(r[' + JSON.stringify(key) + '])return;var api=window.__AGY_THEMES_API__;if(api&&typeof api.registerTheme==="function"){api.registerTheme(' + JSON.stringify(parsed) + ');r[' + JSON.stringify(key) + ']=1;}}catch(e){console.warn("[agy-themes] external json error:",' + JSON.stringify(item.name) + ',e);}})();');\n` +
        `                        }\n` +
        `                    } catch (eJson) {}\n` +
        `                } else {\n` +
        `                    out.push('(function(){try{var r=window.__AGY_EXT_THEMES_LOADED__||(window.__AGY_EXT_THEMES_LOADED__=Object.create(null));if(r[' + JSON.stringify(key) + '])return;var api=window.__AGY_THEMES_API__;if(!api||typeof api.registerTheme!=="function")return;var module={exports:{}};var exports=module.exports;r[' + JSON.stringify(key) + ']=1;\\n' + item.content + '\\n;var exp=module.exports;if(exp&&typeof exp==="object"&&!Array.isArray(exp)){var def=exp.default||exp.theme||exp;if(def&&def.id)api.registerTheme(def);}}catch(e){console.warn("[agy-themes] external theme error:",' + JSON.stringify(item.name) + ',e);}})();');\n` +
        `                }\n` +
        `            }\n` +
        `            return out;\n` +
        `        };\n` +
        `        const inject = () => {\n` +
        `            try {\n` +
        `                if (!wf || !wf.executeJavaScript) return;\n` +
        `                void Promise.resolve(wf.executeJavaScript(payload)).then(() => {\n` +
        `                    const extList = buildExternalThemeSnippets();\n` +
        `                    for (const snippet of extList) {\n` +
        `                        try { void Promise.resolve(wf.executeJavaScript(snippet)).catch(() => {}); } catch (eExt) {}\n` +
        `                    }\n` +
        `                }).catch(() => {});\n` +
        `            } catch (e) {}\n` +
        `        };\n` +
        `        if (typeof document !== 'undefined' && document.readyState === 'loading') {\n` +
        `            document.addEventListener('DOMContentLoaded', inject);\n` +
        `        } else {\n` +
        `            inject();\n` +
        `        }\n` +
        `        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {\n` +
        `            window.addEventListener('load', inject);\n` +
        `        }\n` +
        `        setTimeout(inject, 600);\n` +
        `        setTimeout(inject, 2000);\n` +
        `    } catch (e) {}\n` +
        `})();\n${THEME_CAPSULE_END}`;
}

/**
 * <5ms 极速只读切片巡检：按文件描述符偏移只读 ASAR 头部与 dist/preload.js，绝不加载完整 app.asar。
 * 同时校验主载荷指纹 (AGY_THEME_PAYLOAD_SHA256)、静态内嵌外部主题指纹 (AGY_THEME_EXT_SHA256) 与综合指纹 (AGY_THEME_BUNDLE_SHA256)。
 */
function checkAsarStatusFast(asarPath, expectedPayloadRaw, options) {
    const t0 = Date.now();
    const resolvedExt = resolveExternalThemesFromOptions(options);
    const checkExt = resolvedExt.provided;
    const expectedExtThemes = resolvedExt.themes;
    const expectedExtCount = checkExt ? expectedExtThemes.length : null;
    const emptyErrorResult = (errorMsg) => ({
        installed: false,
        hotReloadCapable: false,
        hasBridge: false,
        hasContextCapsule: false,
        hasChineseLocalization: false,
        embeddedVersion: '',
        embeddedPayloadSha256: '',
        embeddedExtSha256: '',
        embeddedExtCount: null,
        embeddedBundleSha256: '',
        expectedExtCount,
        payloadMatched: null,
        extThemesMatched: null,
        bundleMatched: null,
        error: errorMsg,
        elapsedMs: Date.now() - t0
    });
    let fd = null;
    try {
        fd = fs.openSync(asarPath, 'r');
        const prefix = Buffer.alloc(16);
        const bytesRead = fs.readSync(fd, prefix, 0, 16, 0);
        if (bytesRead < 16 || prefix.readUInt32LE(0) !== 4) {
            return emptyErrorResult('无效的 ASAR 头部格式');
        }
        const headerSize = prefix.readUInt32LE(4);
        const jsonSize = prefix.readUInt32LE(12);
        const dataOffsetBase = 8 + headerSize;

        const jsonBuf = Buffer.alloc(jsonSize);
        fs.readSync(fd, jsonBuf, 0, jsonSize, 16);
        const headerObj = JSON.parse(jsonBuf.toString('utf8'));
        const preloadEntry = headerObj.files && headerObj.files.dist && headerObj.files.dist.files && headerObj.files.dist.files['preload.js'];
        if (!preloadEntry || preloadEntry.unpacked || preloadEntry.offset === undefined) {
            return emptyErrorResult('未找到 dist/preload.js 条目');
        }
        const pOffset = Number(preloadEntry.offset);
        const pSize = Number(preloadEntry.size);
        const pBuf = Buffer.alloc(pSize);
        fs.readSync(fd, pBuf, 0, pSize, dataOffsetBase + pOffset);
        const pStr = pBuf.toString('utf8');

        const startIdx = pStr.indexOf(THEME_CAPSULE_START);
        const endIdx = startIdx >= 0 ? pStr.indexOf(THEME_CAPSULE_END, startIdx) : -1;
        const installed = startIdx >= 0 && endIdx > startIdx;
        const themeSlice = installed ? pStr.slice(startIdx, endIdx + THEME_CAPSULE_END.length) : '';
        const hotReloadCapable = installed && themeSlice.includes(HOT_LOADER_TAG);
        const hasBridge = installed && themeSlice.includes('__AGY_THEME_BRIDGE__');
        const hasContextCapsule = pStr.includes('AGY_CONTEXT_CAPSULE_START');
        const hasChineseLocalization = pStr.includes('ANTIGRAVITY CHINESE LOCALIZATION');

        const embeddedVersion = installed ? extractThemeVersionFromText(themeSlice) : '';
        const shaRegex = new RegExp(`\\/\\*\\s*${PAYLOAD_SHA_PREFIX}:([a-f0-9]{64})\\s*\\*\\/`, 'i');
        const shaMatch = themeSlice.match(shaRegex);
        const embeddedPayloadSha256 = shaMatch ? shaMatch[1].toLowerCase() : '';

        const extShaRegex = new RegExp(`\\/\\*\\s*${EXT_THEMES_SHA_PREFIX}:([a-f0-9]{64})\\s*\\*\\/`, 'i');
        const extShaMatch = themeSlice.match(extShaRegex);
        const embeddedExtSha256 = extShaMatch ? extShaMatch[1].toLowerCase() : '';

        const extCountRegex = new RegExp(`\\/\\*\\s*${EXT_THEMES_COUNT_PREFIX}:(\\d+)\\s*\\*\\/`, 'i');
        const extCountMatch = themeSlice.match(extCountRegex);
        const embeddedExtCount = extCountMatch ? Number(extCountMatch[1]) : null;

        const bundleShaRegex = new RegExp(`\\/\\*\\s*${BUNDLE_SHA_PREFIX}:([a-f0-9]{64})\\s*\\*\\/`, 'i');
        const bundleShaMatch = themeSlice.match(bundleShaRegex);
        const embeddedBundleSha256 = bundleShaMatch ? bundleShaMatch[1].toLowerCase() : '';

        const checkPayload = typeof expectedPayloadRaw === 'string' && expectedPayloadRaw.length > 0;
        let payloadMatched = null;
        if (checkPayload) {
            if (!installed) {
                payloadMatched = false;
            } else if (embeddedPayloadSha256) {
                payloadMatched = embeddedPayloadSha256 === computePayloadSha256(expectedPayloadRaw);
            } else {
                payloadMatched = themeSlice.includes(JSON.stringify(expectedPayloadRaw));
            }
        }

        let extThemesMatched = null;
        if (checkExt) {
            if (!installed) {
                extThemesMatched = false;
            } else if (embeddedExtSha256) {
                extThemesMatched = embeddedExtSha256 === computeExternalThemesSha256(expectedExtThemes);
            } else {
                // 旧版无外部主题指纹标签，统一要求刷新以启用沙箱静态内嵌与综合指纹
                extThemesMatched = false;
            }
        }

        let bundleMatched = null;
        if (checkPayload && checkExt) {
            const expectedBundleSha = computeCombinedBundleSha256(expectedPayloadRaw, expectedExtThemes);
            bundleMatched = Boolean(
                installed &&
                payloadMatched === true &&
                extThemesMatched === true &&
                embeddedBundleSha256 &&
                embeddedBundleSha256 === expectedBundleSha
            );
        } else if (checkPayload) {
            bundleMatched = payloadMatched;
        } else if (checkExt) {
            bundleMatched = extThemesMatched;
        }

        return {
            installed,
            hotReloadCapable,
            hasBridge,
            hasContextCapsule,
            hasChineseLocalization,
            embeddedVersion,
            embeddedPayloadSha256,
            embeddedExtSha256,
            embeddedExtCount,
            embeddedBundleSha256,
            expectedExtCount,
            payloadMatched,
            extThemesMatched,
            bundleMatched,
            preloadSize: pSize,
            elapsedMs: Date.now() - t0
        };
    } catch (err) {
        return emptyErrorResult(err && err.message ? err.message : String(err));
    } finally {
        if (fd !== null) {
            try { fs.closeSync(fd); } catch (e) {}
        }
    }
}

/**
 * 精准剥离 preload.js 中的 AGY_THEME_CAPSULE 区块，绝不碰触 AGY_CONTEXT_CAPSULE 与中文汉化，
 * 并保持原 preload.js 末尾换行符 100% 字节级一致。
 */
function cleanOldThemeCapsuleFromPreload(preloadStr) {
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const blockWithLeadingNl = new RegExp(`\\n${esc(THEME_CAPSULE_START)}[\\s\\S]*?${esc(THEME_CAPSULE_END)}`, 'g');
    let out = String(preloadStr || '').replace(blockWithLeadingNl, '');
    const blockAtStart = new RegExp(`${esc(THEME_CAPSULE_START)}[\\s\\S]*?${esc(THEME_CAPSULE_END)}\\n?`, 'g');
    out = out.replace(blockAtStart, '');
    return out;
}

/**
 * 20ms 级纯内存 ASAR 修补：只修改 dist/preload.js 并精确平移后续文件 offset、重算 integrity 与 4 字节对齐头。
 */
function patchAsarBufferInMemory(asarBuf, payloadRaw, options) {
    if (!Buffer.isBuffer(asarBuf) || asarBuf.length < 16 || asarBuf.readUInt32LE(0) !== 4) {
        throw new Error('无效的 ASAR 头部格式');
    }
    const headerSize = asarBuf.readUInt32LE(4);
    const jsonSize = asarBuf.readUInt32LE(12);
    const dataOffsetBase = 8 + headerSize;
    const headerObj = JSON.parse(asarBuf.subarray(16, 16 + jsonSize).toString('utf8'));

    const preloadEntry = headerObj.files && headerObj.files.dist && headerObj.files.dist.files && headerObj.files.dist.files['preload.js'];
    if (!preloadEntry || preloadEntry.unpacked || preloadEntry.offset === undefined) {
        throw new Error('未在 app.asar 中找到打包态的 dist/preload.js');
    }

    const oldOffset = Number(preloadEntry.offset);
    const oldSize = Number(preloadEntry.size);
    const oldPreloadBuf = asarBuf.subarray(dataOffsetBase + oldOffset, dataOffsetBase + oldOffset + oldSize);
    const oldPreloadStr = oldPreloadBuf.toString('utf8');

    const cleanedStr = cleanOldThemeCapsuleFromPreload(oldPreloadStr);
    const isUninstall = Boolean(options && options.uninstall);
    const newPreloadStr = isUninstall ? cleanedStr : (cleanedStr + buildThemeCapsuleSnippet(payloadRaw, options));
    const newPreloadBuf = Buffer.from(newPreloadStr, 'utf8');
    const newSize = newPreloadBuf.length;
    const delta = newSize - oldSize;

    function shiftOffsets(node) {
        if (!node || !node.files) return;
        for (const entry of Object.values(node.files)) {
            if (entry.files) {
                shiftOffsets(entry);
            } else if (!entry.unpacked && entry.offset !== undefined) {
                const curOff = Number(entry.offset);
                if (curOff > oldOffset) {
                    entry.offset = String(curOff + delta);
                }
            }
        }
    }
    shiftOffsets(headerObj);

    preloadEntry.size = newSize;
    preloadEntry.integrity = computeIntegrity(newPreloadBuf);

    const newJsonBuf = Buffer.from(JSON.stringify(headerObj), 'utf8');
    const newJsonSize = newJsonBuf.length;
    const alignedJsonSize = Math.ceil(newJsonSize / 4) * 4;
    const newHeaderSize = 8 + alignedJsonSize;

    const headerPrefix = Buffer.alloc(16 + alignedJsonSize, 0);
    headerPrefix.writeUInt32LE(4, 0);
    headerPrefix.writeUInt32LE(newHeaderSize, 4);
    headerPrefix.writeUInt32LE(newHeaderSize - 4, 8);
    headerPrefix.writeUInt32LE(newJsonSize, 12);
    newJsonBuf.copy(headerPrefix, 16);

    const beforeData = asarBuf.subarray(dataOffsetBase, dataOffsetBase + oldOffset);
    const afterData = asarBuf.subarray(dataOffsetBase + oldOffset + oldSize);

    return Buffer.concat([headerPrefix, beforeData, newPreloadBuf, afterData]);
}

function getAsarDataSlice(asarBuf) {
    if (!Buffer.isBuffer(asarBuf) || asarBuf.length < 16 || asarBuf.readUInt32LE(0) !== 4) {
        return null;
    }
    const headerSize = asarBuf.readUInt32LE(4);
    const dataOffsetBase = 8 + headerSize;
    if (dataOffsetBase > asarBuf.length) return null;
    return asarBuf.subarray(dataOffsetBase);
}

/**
 * 导出网页端适配器 (Chrome/Edge Manifest V3 MAIN world 扩展 + Tampermonkey 油猴脚本)
 * 输出目录：~/.gemini/tools/antigravity-themes-web/
 * 同时由 Node 端扫描并内嵌外部自定义主题 (*.js / *.json)，确保网页端零依赖本地文件系统即可使用全部自定义主题。
 */
function exportWebAdapters(payloadRaw, options) {
    try {
        const opts = options || {};
        const realHome = opts.realHome || resolveRealUserHome();
        const geminiDir = path.join(realHome, '.gemini');
        const toolsDir = path.join(geminiDir, 'tools');
        const webDir = path.join(toolsDir, WEB_DIR_NAME);
        const geminiExisted = fs.existsSync(geminiDir);
        const toolsExisted = fs.existsSync(toolsDir);
        fs.mkdirSync(webDir, { recursive: true });

        const externalThemes = Array.isArray(opts.externalThemes)
            ? normalizeExternalThemesList(opts.externalThemes)
            : scanExternalThemeFiles(resolveExternalThemesDir({ themesDir: opts.themesDir, realHome }));
        const extFooter = buildWebExternalThemesFooter(externalThemes);
        const combinedWebPayload = extFooter ? (String(payloadRaw || '') + extFooter) : String(payloadRaw || '');

        const manifest = {
            manifest_version: 3,
            name: 'Antigravity Themes (动态字符画主题)',
            version: WEB_ADAPTER_VERSION,
            description: 'Antigravity 2.0 精选动态 ASCII 字符画壁纸与整窗主题引擎（桌面端 & 网页端同源内核，支持悬停实时预览）',
            content_scripts: [
                {
                    matches: [
                        'https://*.google.com/*',
                        'https://*.cloud.google.com/*',
                        'https://*.antigravity.google/*',
                        'http://localhost:*/*',
                        'http://127.0.0.1:*/*'
                    ],
                    js: [HOT_PAYLOAD_NAME],
                    run_at: 'document_start',
                    world: 'MAIN'
                }
            ]
        };

        fs.writeFileSync(path.join(webDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
        fs.writeFileSync(path.join(webDir, HOT_PAYLOAD_NAME), combinedWebPayload, 'utf8');

        const userScriptHeader = [
            '// ==UserScript==',
            '// @name         Antigravity Themes (动态字符画主题)',
            '// @namespace    https://github.com/akelabs/antigravity-themes',
            `// @version      ${WEB_ADAPTER_VERSION}`,
            '// @description  Antigravity 2.0 精选动态 ASCII 字符画壁纸与整窗主题引擎（底部原生主题按钮一键切换 / 悬停实时预览）',
            '// @match        https://*.google.com/*',
            '// @match        https://*.cloud.google.com/*',
            '// @match        https://*.antigravity.google/*',
            '// @run-at       document-start',
            '// @grant        none',
            '// ==/UserScript==',
            ''
        ].join('\n');

        fs.writeFileSync(path.join(webDir, 'antigravity-themes.user.js'), userScriptHeader + combinedWebPayload, 'utf8');
        restoreRealUserOwnership(!geminiExisted ? geminiDir : (!toolsExisted ? toolsDir : webDir));
        const extSuffix = externalThemes.length > 0 ? `（已内嵌 ${externalThemes.length} 套外部主题）` : '';
        console.log(`[√] 已同步生成网页端适配器目录: ${webDir}${extSuffix}`);
        return { ok: true, webDir, externalThemeCount: externalThemes.length };
    } catch (e) {
        const detail = e && e.message ? e.message : String(e);
        console.warn(`[警告] 导出网页端适配器失败: ${detail}`);
        if (options && options.strict) {
            process.exitCode = 1;
            throw e;
        }
        return { ok: false, webDir: '', externalThemeCount: 0 };
    }
}

/**
 * 同步载荷副本到 ~/.gemini/tools/theme-capsule-payload.js，并确保外部自定义主题目录存在。
 */
function syncHotReloadAssets(payloadRaw, options) {
    try {
        const opts = options || {};
        const realHome = opts.realHome || resolveRealUserHome();
        const geminiDir = path.join(realHome, '.gemini');
        const toolsDir = path.join(geminiDir, 'tools');
        const themesDir = resolveExternalThemesDir({ themesDir: opts.themesDir, realHome });
        const hotPayloadPath = path.join(toolsDir, HOT_PAYLOAD_NAME);
        const geminiExisted = fs.existsSync(geminiDir);
        const toolsExisted = fs.existsSync(toolsDir);

        fs.mkdirSync(toolsDir, { recursive: true });
        fs.mkdirSync(themesDir, { recursive: true });

        let needWrite = true;
        if (fs.existsSync(hotPayloadPath)) {
            try {
                const existing = fs.readFileSync(hotPayloadPath, 'utf8');
                if (existing === payloadRaw) needWrite = false;
            } catch (e) {}
        }
        if (needWrite) {
            const tmp = `${hotPayloadPath}.${process.pid}.${Date.now()}.tmp`;
            fs.writeFileSync(tmp, payloadRaw, 'utf8');
            fs.renameSync(tmp, hotPayloadPath);
        }

        restoreRealUserOwnership(!geminiExisted ? geminiDir : (!toolsExisted ? toolsDir : toolsDir));
        return { ok: true, hotPayloadPath, themesDir };
    } catch (e) {
        return { ok: false, hotPayloadPath: '', themesDir: '' };
    }
}

/**
 * 校验命令行参数合法性：拦截未知选项、误输位置参数（无 '-' 前缀）及带值参数缺失/空值。
 */
function validateCliArgs(args) {
    if (!Array.isArray(args)) {
        return { ok: false, exitCode: 2, message: '[ERROR] 命令行参数列表无效。' };
    }

    const booleanFlags = new Set([
        '--dry-run', '--schedule', '--worker', '--daemon-restart', '--noop-test',
        '--sync', '--web-only', '--check', '--ensure', '--embed-only', '--uninstall',
        '--no-restart', '--confirm', '--yes', '-y', '--clean', '--help', '-h'
    ]);
    const valueFlags = new Set(['--asar', '--install-dir', '--arch', '--run-id', '--payload', '--themes-dir']);

    for (let i = 0; i < args.length; i++) {
        const raw = args[i];
        const a = typeof raw === 'string' ? raw : String(raw ?? '');

        if (!a || !a.startsWith('-')) {
            const cleanWord = a.trim().replace(/^--+/, '');
            const suggestFlag = cleanWord ? `--${cleanWord}` : '--help';
            return {
                ok: false,
                exitCode: 2,
                message: `[ERROR] 未识别的位置参数 "${a}"（是否想输入 "${suggestFlag}"？），已中止执行以防误操作。请运行 --help 查看支持参数。`
            };
        }

        if (valueFlags.has(a)) {
            const next = args[i + 1];
            if (next === undefined) {
                return {
                    ok: false,
                    exitCode: 2,
                    message: `[ERROR] 参数 "${a}" 缺少参数值。请运行 --help 查看支持参数。`
                };
            }
            const nextStr = String(next);
            if (!nextStr.trim()) {
                return {
                    ok: false,
                    exitCode: 2,
                    message: `[ERROR] 参数 "${a}" 的值不能为空字符串。`
                };
            }
            if (nextStr.startsWith('-')) {
                return {
                    ok: false,
                    exitCode: 2,
                    message: `[ERROR] 参数 "${a}" 缺少有效值（遇到选项 "${nextStr}"）。`
                };
            }
            if (a === '--arch') {
                try {
                    normalizeMacArch(nextStr);
                } catch (archErr) {
                    return {
                        ok: false,
                        exitCode: 2,
                        message: archErr && archErr.message ? archErr.message : String(archErr)
                    };
                }
            }
            i++;
            continue;
        }

        const eqIdx = a.indexOf('=');
        if (eqIdx !== -1) {
            const key = a.slice(0, eqIdx);
            const val = a.slice(eqIdx + 1);
            if (!valueFlags.has(key)) {
                return {
                    ok: false,
                    exitCode: 2,
                    message: `[ERROR] 未识别的参数 "${a}"，已中止执行。请运行 --help 查看支持参数。`
                };
            }
            if (!val.trim() || val.startsWith('-')) {
                return {
                    ok: false,
                    exitCode: 2,
                    message: `[ERROR] 参数 "${key}" 的值无效或为空: "${val}"。`
                };
            }
            if (key === '--arch') {
                try {
                    normalizeMacArch(val);
                } catch (archErr) {
                    return {
                        ok: false,
                        exitCode: 2,
                        message: archErr && archErr.message ? archErr.message : String(archErr)
                    };
                }
            }
            continue;
        }

        if (!booleanFlags.has(a)) {
            return {
                ok: false,
                exitCode: 2,
                message: `[ERROR] 未识别的参数 "${a}"，已中止执行。请运行 --help 查看支持参数。`
            };
        }
    }

    return { ok: true, exitCode: 0, message: '' };
}

function parseValueArg(args, flagNames) {
    if (!Array.isArray(args)) return '';
    const names = Array.isArray(flagNames) ? flagNames : [flagNames];
    let result = '';
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (names.includes(a)) {
            const next = args[i + 1];
            if (next !== undefined && String(next).trim() !== '' && !String(next).startsWith('-')) {
                result = String(next);
                i++;
            }
        } else if (typeof a === 'string') {
            for (const name of names) {
                const prefix = `${name}=`;
                if (a.startsWith(prefix)) {
                    const val = a.slice(prefix.length);
                    if (val.trim() !== '' && !val.startsWith('-')) result = val;
                }
            }
        }
    }
    return result;
}

function parseAsarArg(args) {
    return parseValueArg(args, ['--asar', '--install-dir']);
}

function parsePayloadArg(args) {
    return parseValueArg(args, ['--payload']);
}

function parseRunIdArg(args) {
    return parseValueArg(args, ['--run-id']);
}

function parseThemesDirArg(args) {
    return parseValueArg(args, ['--themes-dir']);
}

/**
 * 解析主题载荷文件路径（按优先级）：
 * 1. --payload 显式指定
 * 2. 仓库构建产物 <installerDir>/dist/theme-capsule-payload.js
 * 3. 安装器同目录 <installerDir>/theme-capsule-payload.js
 * 4. 用户热加载目录 <realHome>/.gemini/tools/theme-capsule-payload.js
 */
function resolvePayloadPath(customPayloadArg, options) {
    const opts = options || {};
    const existsFn = typeof opts.existsSync === 'function' ? opts.existsSync : fs.existsSync;
    const baseDir = opts.baseDir || __dirname;
    const realHome = opts.realHome || resolveRealUserHome(opts);

    if (customPayloadArg) {
        const resolved = path.resolve(customPayloadArg);
        if (existsFn(resolved)) return resolved;
        throw new Error(`指定的 --payload 文件不存在: ${customPayloadArg}`);
    }

    const candidates = [
        path.join(baseDir, 'dist', HOT_PAYLOAD_NAME),
        path.join(baseDir, HOT_PAYLOAD_NAME),
        path.join(realHome, '.gemini', 'tools', HOT_PAYLOAD_NAME)
    ];

    for (const c of candidates) {
        if (c && existsFn(c)) return c;
    }
    return '';
}

function isSkippedMacAppBundlePath(p) {
    if (!p || typeof p !== 'string') return false;
    const norm = p.replace(/\\/g, '/');
    if (/\/\.Trash(?:\/|$)/i.test(norm)) return true;
    if (/\/AppTranslocation(?:\/|$)/i.test(norm)) return true;
    if (/\.timemachine/i.test(norm)) return true;
    if (!/^\/System\/Volumes\/Data(?:\/|$)/i.test(norm) && /(?:^|\/)Volumes(?:\/|$)/i.test(norm)) return true;
    return false;
}

function resolveAsarFromPath(inputPath, options) {
    if (!inputPath) return '';
    const opts = options || {};
    const existsFn = typeof opts.existsSync === 'function' ? opts.existsSync : fs.existsSync;
    const statFn = typeof opts.statSync === 'function' ? opts.statSync : fs.statSync;
    const pathImpl = opts.pathImpl || path;

    const resolved = pathImpl.resolve ? pathImpl.resolve(inputPath) : path.resolve(inputPath);
    if (!existsFn(resolved)) return '';

    try {
        if (statFn(resolved).isFile()) {
            return resolved;
        }
    } catch (e) {}

    const subCandidates = [
        pathImpl.join(resolved, 'Contents', 'Resources', 'app.asar'),
        pathImpl.join(resolved, 'resources', 'app.asar'),
        pathImpl.join(resolved, 'app.asar')
    ];
    for (const c of subCandidates) {
        if (existsFn(c)) return c;
    }
    return '';
}

function findAsarPath(customAsarPath, options) {
    const opts = options || {};
    const platform = opts.platform || process.platform;
    const env = opts.env || process.env;
    const existsFn = typeof opts.existsSync === 'function' ? opts.existsSync : fs.existsSync;
    const statFn = typeof opts.statSync === 'function' ? opts.statSync : fs.statSync;
    const execSyncFn = typeof opts.execSync === 'function' ? opts.execSync : child_process.execSync;
    const pathImpl = opts.pathImpl || path;
    const realHome = opts.realHome || resolveRealUserHome({ platform, env, existsSync: existsFn });

    if (customAsarPath) {
        const direct = resolveAsarFromPath(customAsarPath, { existsSync: existsFn, statSync: statFn, pathImpl });
        if (direct) return direct;
        throw new Error(`指定的 --asar / --install-dir 路径未包含有效 app.asar: ${customAsarPath}`);
    }

    const candidates = [];
    const pushDirOrAsar = (dirOrFile) => {
        if (!dirOrFile) return;
        const resolved = resolveAsarFromPath(dirOrFile, { existsSync: existsFn, statSync: statFn, pathImpl });
        if (resolved) candidates.push(resolved);
    };

    let sawReadOnlyMacInstance = false;

    if (platform === 'darwin') {
        pushDirOrAsar(env.ANTIGRAVITY_INSTALL_DIR);
        pushDirOrAsar(env.ANTIGRAVITY_HOME);

        try {
            const psOut = execSyncFn('ps -ax -o command=', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
            for (const rawLine of String(psOut).split(/\r?\n/)) {
                const line = rawLine.trim();
                const m = line.match(/^(.*?\.app)\/Contents\/MacOS\/Antigravity(?:\s|$)/);
                if (m && m[1]) {
                    const appDir = m[1].trim();
                    if (isSkippedMacAppBundlePath(appDir)) {
                        const normApp = appDir.replace(/\\/g, '/');
                        if (/\/AppTranslocation(?:\/|$)/i.test(normApp) || /(?:^|\/)Volumes(?:\/|$)/i.test(normApp)) {
                            sawReadOnlyMacInstance = true;
                        }
                        continue;
                    }
                    candidates.push(pathImpl.join(appDir, 'Contents', 'Resources', 'app.asar'));
                }
            }
        } catch (e) {}

        candidates.push('/Applications/Antigravity.app/Contents/Resources/app.asar');
        candidates.push(pathImpl.join(realHome, 'Applications', 'Antigravity.app', 'Contents', 'Resources', 'app.asar'));

        for (const c of candidates) {
            if (c && existsFn(c)) return c;
        }

        try {
            const mdOut = execSyncFn('mdfind \'kMDItemFSName == "Antigravity.app"\'', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
            for (const rawLine of String(mdOut).split(/\r?\n/)) {
                const appDir = rawLine.trim();
                if (appDir && appDir.endsWith('.app') && !isSkippedMacAppBundlePath(appDir)) {
                    const asarCandidate = pathImpl.join(appDir, 'Contents', 'Resources', 'app.asar');
                    candidates.push(asarCandidate);
                    if (existsFn(asarCandidate)) return asarCandidate;
                }
            }
        } catch (e) {}
    } else if (platform === 'linux') {
        pushDirOrAsar(env.ANTIGRAVITY_INSTALL_DIR);
        pushDirOrAsar(env.ANTIGRAVITY_HOME);
        candidates.push('/opt/Antigravity/resources/app.asar');
        candidates.push('/opt/antigravity/resources/app.asar');
        candidates.push('/usr/share/antigravity/resources/app.asar');
    } else {
        pushDirOrAsar(env.ANTIGRAVITY_INSTALL_DIR);
        pushDirOrAsar(env.ANTIGRAVITY_HOME);
        if (platform === 'win32') {
            try {
                const exeOut = execSyncFn(
                    'powershell.exe -NoProfile -Command "(Get-Process -Name Antigravity -ErrorAction SilentlyContinue | Select-Object -First 1).Path"',
                    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }
                ).trim();
                if (exeOut && existsFn(exeOut)) {
                    candidates.push(pathImpl.join(pathImpl.dirname(exeOut), 'resources', 'app.asar'));
                }
            } catch (e) {}
        }
        const localAppData = env.LOCALAPPDATA || pathImpl.join(os.homedir(), 'AppData', 'Local');
        candidates.push(pathImpl.join(localAppData, 'Programs', 'antigravity', 'resources', 'app.asar'));
        candidates.push(pathImpl.join(localAppData, 'Programs', 'Antigravity', 'resources', 'app.asar'));
        if (env.ProgramFiles) {
            candidates.push(pathImpl.join(env.ProgramFiles, 'Antigravity', 'resources', 'app.asar'));
        }
    }

    for (const c of candidates) {
        if (c && existsFn(c)) return c;
    }
    const roHint = sawReadOnlyMacInstance
        ? '；检测到 Antigravity 正从只读镜像或临时隔离目录运行，请先将 Antigravity.app 拖入 /Applications 后重试'
        : '';
    throw new Error('未找到 Antigravity app.asar，已检查路径: ' + candidates.join(', ') + roHint);
}

function resolveMacAppBundleFromAsar(asarPath) {
    if (!asarPath) return '';
    const usePosix = process.platform === 'win32' && String(asarPath).startsWith('/');
    const pMod = usePosix ? path.posix : path;
    let cur = pMod.resolve(asarPath);
    for (let i = 0; i < 6; i++) {
        if (cur.endsWith('.app')) return cur;
        const parent = pMod.dirname(cur);
        if (parent === cur) break;
        cur = parent;
    }
    return '';
}

function matchMacAntigravityCommOutput(psOut) {
    if (!psOut) return false;
    for (const rawLine of String(psOut).split(/\r?\n/)) {
        const line = rawLine.trim();
        if (/\/Contents\/MacOS\/Antigravity$/.test(line)) {
            return true;
        }
    }
    return false;
}

function isAntigravityRunning() {
    if (process.platform === 'win32') {
        try {
            const tl = child_process.execSync('tasklist /fi "imagename eq Antigravity.exe" /nh', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
            return tl.toLowerCase().includes('antigravity.exe');
        } catch (e) {
            return false;
        }
    }
    if (process.platform === 'darwin') {
        try {
            const pgOut = child_process.execFileSync('pgrep', ['-x', 'Antigravity'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
            if (pgOut.length > 0) return true;
        } catch (e) {}
        try {
            const psOut = child_process.execFileSync('ps', ['-ax', '-o', 'comm='], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
            return matchMacAntigravityCommOutput(psOut);
        } catch (e) {
            return false;
        }
    }
    if (process.platform === 'linux') {
        try {
            const pgOut = child_process.execFileSync('pgrep', ['-x', 'antigravity'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
            if (pgOut.length > 0) return true;
        } catch (e) {}
    }
    return false;
}

function isTargetAntigravityRunning(asarPath, options) {
    if (!asarPath) return false;
    const opts = options || {};
    const platform = opts.platform || process.platform;
    const pathImpl = opts.pathImpl || (platform === 'win32' ? path.win32 : (platform === 'darwin' || platform === 'linux' ? path.posix : path));
    const existsFn = typeof opts.existsSync === 'function' ? opts.existsSync : fs.existsSync;
    const realpathFn = typeof opts.realpathSync === 'function' ? opts.realpathSync : (opts.existsSync ? null : fs.realpathSync);
    const readlinkFn = typeof opts.readlinkSync === 'function' ? opts.readlinkSync : fs.readlinkSync;
    const execFileSyncFn = typeof opts.execFileSync === 'function' ? opts.execFileSync : child_process.execFileSync;

    const normalizeComparablePath = (p) => {
        if (!p || typeof p !== 'string') return '';
        const cleaned = p.trim().replace(/\s+\(deleted\)$/, '');
        if (!cleaned) return '';
        let resolved = cleaned;
        if (realpathFn) {
            try {
                resolved = realpathFn(cleaned);
            } catch (e) {
                resolved = pathImpl.resolve ? pathImpl.resolve(cleaned) : cleaned;
            }
        } else if (pathImpl.resolve) {
            resolved = pathImpl.resolve(cleaned);
        }
        if (platform === 'win32') {
            return resolved.replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase();
        }
        return resolved.replace(/\\/g, '/').replace(/\/+$/, '');
    };

    if (platform === 'win32') {
        const installRoot = pathImpl.dirname(pathImpl.dirname(asarPath));
        const targetExe = pathImpl.join(installRoot, 'Antigravity.exe');
        if (!existsFn(targetExe)) return false;
        const normTarget = normalizeComparablePath(targetExe);
        try {
            const psCmd = '(Get-Process -Name Antigravity -ErrorAction SilentlyContinue | ForEach-Object { $_.Path }) -join "`n"';
            const out = execFileSyncFn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psCmd], {
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'ignore'],
                windowsHide: true
            });
            for (const rawLine of String(out || '').split(/\r?\n/)) {
                const line = rawLine.trim();
                if (!line) continue;
                if (normalizeComparablePath(line) === normTarget) {
                    return true;
                }
            }
        } catch (e) {}
        return false;
    }

    if (platform === 'darwin') {
        const appBundle = opts.appBundle !== undefined ? opts.appBundle : resolveMacAppBundleFromAsar(asarPath);
        if (!appBundle) return false;
        const targetBin = pathImpl.join(appBundle, 'Contents', 'MacOS', 'Antigravity');
        if (!existsFn(targetBin)) return false;
        const normTarget = normalizeComparablePath(targetBin);
        try {
            const psOut = execFileSyncFn('ps', ['-ax', '-o', 'comm='], {
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'ignore']
            });
            for (const rawLine of String(psOut || '').split(/\r?\n/)) {
                const line = rawLine.trim();
                if (!line) continue;
                if (normalizeComparablePath(line) === normTarget) {
                    return true;
                }
            }
        } catch (e) {}
        return false;
    }

    if (platform === 'linux') {
        const installRoot = pathImpl.dirname(pathImpl.dirname(asarPath));
        const candidates = [
            pathImpl.join(installRoot, 'antigravity'),
            pathImpl.join(installRoot, 'Antigravity')
        ].filter((c) => existsFn(c));
        if (candidates.length === 0) return false;
        const targetSet = new Set(candidates.map(normalizeComparablePath));
        const pidSet = new Set();
        for (const procName of ['antigravity', 'Antigravity']) {
            try {
                const pgOut = execFileSyncFn('pgrep', ['-x', procName], {
                    encoding: 'utf8',
                    stdio: ['ignore', 'pipe', 'ignore']
                });
                for (const rawPid of String(pgOut || '').split(/\r?\n/)) {
                    const pid = rawPid.trim();
                    if (/^\d+$/.test(pid)) pidSet.add(pid);
                }
            } catch (e) {}
        }
        for (const pid of pidSet) {
            try {
                const exePath = readlinkFn(`/proc/${pid}/exe`);
                if (exePath && targetSet.has(normalizeComparablePath(exePath))) {
                    return true;
                }
            } catch (e) {}
        }
        return false;
    }

    return false;
}

function killAntigravitySync() {
    if (process.platform !== 'win32') return;
    try {
        child_process.execSync('taskkill /F /IM Antigravity.exe /T >nul 2>nul', { stdio: 'ignore', windowsHide: true });
    } catch (e) {}
    try {
        child_process.execSync('powershell.exe -NoProfile -Command "Stop-Process -Name Antigravity -Force -ErrorAction SilentlyContinue"', { stdio: 'ignore', windowsHide: true });
    } catch (e) {}
}

function stopMacAntigravityForRestart() {
    if (process.platform !== 'darwin') return;
    try {
        child_process.execFileSync('killall', ['-TERM', 'Antigravity'], { stdio: 'ignore' });
    } catch (e) {}

    const waitStart = Date.now();
    while (Date.now() - waitStart < 2500) {
        sleepSync(250);
        if (!isAntigravityRunning()) break;
    }

    try {
        const psOut = child_process.execFileSync('ps', ['-ax', '-o', 'pid=,comm='], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
        for (const rawLine of String(psOut).split(/\r?\n/)) {
            const line = rawLine.trim();
            const m = line.match(/^(\d+)\s+(.+)$/);
            if (!m) continue;
            const pid = Number(m[1]);
            const comm = m[2].trim();
            if (
                pid > 0 &&
                pid !== process.pid &&
                (/\/Contents\/MacOS\/Antigravity$/.test(comm) || /\/Contents\/Frameworks\/Antigravity Helper/.test(comm))
            ) {
                try { process.kill(pid, 'SIGKILL'); } catch (e2) {}
            }
        }
    } catch (e) {}

    try { child_process.execFileSync('killall', ['-KILL', 'Antigravity'], { stdio: 'ignore' }); } catch (e) {}
    try { child_process.execFileSync('pkill', ['-KILL', '-f', '/Contents/Frameworks/Antigravity Helper'], { stdio: 'ignore' }); } catch (e) {}
    sleepSync(600);
}

function stopLinuxAntigravityForRestart(options) {
    const opts = options || {};
    const platform = opts.platform || process.platform;
    if (platform !== 'linux') return;
    const execFileSyncFn = typeof opts.execFileSync === 'function' ? opts.execFileSync : child_process.execFileSync;
    const isRunningFn = typeof opts.isRunning === 'function' ? opts.isRunning : isAntigravityRunning;
    const sleepFn = typeof opts.sleep === 'function' ? opts.sleep : sleepSync;

    try {
        execFileSyncFn('pkill', ['-TERM', '-x', 'antigravity'], { stdio: 'ignore' });
    } catch (e) {}

    const waitStart = Date.now();
    while (Date.now() - waitStart < 2500) {
        sleepFn(250);
        if (!isRunningFn()) break;
    }

    if (isRunningFn()) {
        try {
            execFileSyncFn('pkill', ['-KILL', '-x', 'antigravity'], { stdio: 'ignore' });
        } catch (e) {}
        sleepFn(400);
    }
}

function startLinuxAntigravityApp(asarPath, options) {
    const opts = options || {};
    const existsFn = typeof opts.existsSync === 'function' ? opts.existsSync : fs.existsSync;
    const spawnFn = typeof opts.spawn === 'function' ? opts.spawn : child_process.spawn;
    const getuidFn = typeof opts.getuid === 'function' ? opts.getuid : (process.getuid ? () => process.getuid() : () => 1000);
    const env = opts.env || process.env;
    const cleanEnv = Object.assign({}, env);
    delete cleanEnv.ELECTRON_RUN_AS_NODE;
    delete cleanEnv.ELECTRON_NO_ATTACH_CONSOLE;
    delete cleanEnv.NODE_OPTIONS;
    delete cleanEnv.VSCODE_IPC_HOOK;
    delete cleanEnv.VSCODE_NLS_CONFIG;

    const installRoot = asarPath ? path.dirname(path.dirname(asarPath)) : '';
    const candidates = [];
    if (installRoot) {
        candidates.push(path.join(installRoot, 'antigravity'));
        candidates.push(path.join(installRoot, 'Antigravity'));
    }
    let binToRun = '';
    for (const c of candidates) {
        if (existsFn(c)) {
            binToRun = c;
            break;
        }
    }
    if (!binToRun) return false;

    try {
        let child = null;
        if (getuidFn() === 0 && cleanEnv.SUDO_USER && cleanEnv.SUDO_USER !== 'root') {
            child = spawnFn('sudo', ['-u', cleanEnv.SUDO_USER, binToRun], {
                cwd: path.dirname(binToRun),
                detached: true,
                stdio: 'ignore',
                env: cleanEnv
            });
        } else {
            child = spawnFn(binToRun, [], {
                cwd: path.dirname(binToRun),
                detached: true,
                stdio: 'ignore',
                env: cleanEnv
            });
        }
        if (child && typeof child.unref === 'function') child.unref();
        return true;
    } catch (e) {
        return false;
    }
}

function startAntigravityApp(agyExe, options) {
    const opts = options || {};
    const existsFn = typeof opts.existsSync === 'function' ? opts.existsSync : fs.existsSync;
    const spawnFn = typeof opts.spawn === 'function' ? opts.spawn : child_process.spawn;
    if (!agyExe || !existsFn(agyExe)) return false;
    const agyDir = path.dirname(agyExe);
    const cleanEnv = Object.assign({}, opts.env || process.env);
    delete cleanEnv.ELECTRON_RUN_AS_NODE;
    delete cleanEnv.ELECTRON_NO_ATTACH_CONSOLE;
    delete cleanEnv.NODE_OPTIONS;
    delete cleanEnv.VSCODE_IPC_HOOK;
    delete cleanEnv.VSCODE_NLS_CONFIG;
    try {
        const child = spawnFn(agyExe, [], {
            cwd: agyDir,
            detached: true,
            stdio: 'ignore',
            env: cleanEnv
        });
        if (child && typeof child.unref === 'function') child.unref();
        return true;
    } catch (e) {
        try {
            const fallback = spawnFn('explorer.exe', [agyExe], {
                cwd: agyDir,
                detached: true,
                stdio: 'ignore',
                env: cleanEnv
            });
            if (fallback && typeof fallback.unref === 'function') fallback.unref();
            return true;
        } catch (e2) {
            return false;
        }
    }
}

function startMacAntigravityApp(appBundle, options) {
    if (!appBundle || !fs.existsSync(appBundle)) return false;
    const opts = options || {};
    const env = opts.env || process.env;
    const execFileSyncFn = typeof opts.execFileSync === 'function' ? opts.execFileSync : child_process.execFileSync;
    const getuidFn = typeof opts.getuid === 'function' ? opts.getuid : (process.getuid ? () => process.getuid() : () => 1000);
    const cleanEnv = Object.assign({}, env);
    delete cleanEnv.ELECTRON_RUN_AS_NODE;
    delete cleanEnv.ELECTRON_NO_ATTACH_CONSOLE;
    delete cleanEnv.NODE_OPTIONS;
    delete cleanEnv.VSCODE_IPC_HOOK;
    delete cleanEnv.VSCODE_NLS_CONFIG;

    try {
        if (getuidFn() === 0 && cleanEnv.SUDO_USER && cleanEnv.SUDO_USER !== 'root') {
            execFileSyncFn('sudo', ['-u', cleanEnv.SUDO_USER, 'open', '-a', appBundle], { stdio: 'ignore', env: cleanEnv });
        } else {
            execFileSyncFn('open', ['-a', appBundle], { stdio: 'ignore', env: cleanEnv });
        }
        return true;
    } catch (e) {
        return false;
    }
}

function ensureMacWritePermissionIfNeeded(asarPath, options) {
    const opts = options || {};
    const platform = opts.platform || process.platform;
    if (platform !== 'darwin') return { ok: true, elevated: false };

    const env = opts.env || process.env;
    const existsFn = typeof opts.existsSync === 'function' ? opts.existsSync : fs.existsSync;
    const accessFn = typeof opts.accessSync === 'function' ? opts.accessSync : fs.accessSync;
    const spawnSyncFn = typeof opts.spawnSync === 'function' ? opts.spawnSync : child_process.spawnSync;
    const getuidFn = typeof opts.getuid === 'function' ? opts.getuid : (process.getuid ? () => process.getuid() : () => 1000);
    const isTTY = typeof opts.isTTY === 'boolean' ? opts.isTTY : Boolean(process.stdin && process.stdin.isTTY);
    const execPath = opts.execPath || process.execPath;
    const argv = opts.argv || process.argv;
    const exitFn = typeof opts.exit === 'function' ? opts.exit : (code) => process.exit(code);
    const pathImpl = opts.pathImpl || path;

    const resourcesDir = pathImpl.dirname(asarPath);
    const targetsToCheck = [resourcesDir, asarPath];
    const contentsDir = pathImpl.dirname(resourcesDir);
    const plistPath = pathImpl.join(contentsDir, 'Info.plist');
    if (pathImpl.basename(resourcesDir) === 'Resources' && pathImpl.basename(contentsDir) === 'Contents' && existsFn(plistPath)) {
        targetsToCheck.push(plistPath);
    }

    let needsElevation = false;
    for (const t of targetsToCheck) {
        if (!existsFn(t)) continue;
        try {
            accessFn(t, fs.constants.W_OK);
        } catch (err) {
            needsElevation = true;
            break;
        }
    }

    if (!needsElevation || getuidFn() === 0) {
        return { ok: true, elevated: false };
    }

    if (isTTY) {
        console.log('[权限] 检测到当前用户对 macOS Antigravity 应用目录缺少写入权限，正在请求管理员权限 (sudo)...');
        console.log('[Permission] Write permission is required for Antigravity.app. Requesting sudo elevation...');
        const sudoUser = (env.SUDO_USER && env.SUDO_USER !== 'root')
            ? env.SUDO_USER
            : (env.USER || env.LOGNAME || '');
        const sudoArgs = ['env', `PATH=${env.PATH || ''}`];
        if (sudoUser) sudoArgs.push(`SUDO_USER=${sudoUser}`);
        if (env.ANTIGRAVITY_INSTALL_DIR) sudoArgs.push(`ANTIGRAVITY_INSTALL_DIR=${env.ANTIGRAVITY_INSTALL_DIR}`);
        if (env.ANTIGRAVITY_HOME) sudoArgs.push(`ANTIGRAVITY_HOME=${env.ANTIGRAVITY_HOME}`);
        sudoArgs.push(execPath, ...argv.slice(1));

        const res = spawnSyncFn('sudo', sudoArgs, { stdio: 'inherit' });
        const status = (res && typeof res.status === 'number') ? res.status : 1;
        exitFn(status);
        return { ok: status === 0, elevated: true, status };
    }

    throw new Error(
        '当前用户对 macOS 应用目录缺少写入权限，且处于非交互式终端，无法弹出 sudo 密码提示。' +
        '请使用 sudo 手动重新运行（例如: sudo node install-theme-capsule.js）。\n' +
        '[Permission Denied] Insufficient write permissions for Antigravity.app in a non-TTY shell. Please rerun with sudo.'
    );
}

function writeAsarAtomic(asarPath, patchedBuf) {
    let origMode = 0o644;
    try {
        origMode = fs.statSync(asarPath).mode & 0o777;
    } catch (e) {}
    const tmpPath = path.join(path.dirname(asarPath), `.app.asar.agy-themes-${process.pid}-${Date.now()}.tmp`);
    try {
        fs.writeFileSync(tmpPath, patchedBuf, { mode: origMode });
        try { fs.chmodSync(tmpPath, origMode); } catch (e) {}
        fs.renameSync(tmpPath, asarPath);
    } catch (err) {
        try {
            if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
        } catch (cleanupErr) {}
        throw err;
    }
}

function atomicCopyFile(srcPath, destPath) {
    let origMode = 0o644;
    try {
        origMode = fs.statSync(srcPath).mode & 0o777;
    } catch (e) {}
    const tmpPath = path.join(
        path.dirname(destPath),
        `.${path.basename(destPath)}.agy-themes-${process.pid}-${Date.now()}.tmp`
    );
    try {
        fs.copyFileSync(srcPath, tmpPath);
        try { fs.chmodSync(tmpPath, origMode); } catch (e) {}
        fs.renameSync(tmpPath, destPath);
    } catch (err) {
        try {
            if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
        } catch (cleanupErr) {}
        throw err;
    }
}

/**
 * 首次注入主题胶囊前的独立备份（使用专属后缀 .agy-themes.orig.bak，绝不覆盖上下文胶囊的 .orig.bak）。
 */
function backupOriginalBundleFiles(asarPath, options) {
    const opts = options || {};
    if (opts.uninstall) {
        return { asarBackedUp: false, plistBackedUp: false, skipped: true };
    }
    if (!asarPath || !fs.existsSync(asarPath)) {
        return { asarBackedUp: false, plistBackedUp: false, skipped: true };
    }
    const status = checkAsarStatusFast(asarPath);
    if (status.error || status.installed !== false) {
        return { asarBackedUp: false, plistBackedUp: false, skipped: true };
    }

    let asarBackedUp = false;
    let plistBackedUp = false;

    const asarBakPath = `${asarPath}${BACKUP_SUFFIX}`;
    if (!fs.existsSync(asarBakPath)) {
        atomicCopyFile(asarPath, asarBakPath);
        asarBackedUp = true;
    }

    const appBundle = opts.appBundle !== undefined ? opts.appBundle : resolveMacAppBundleFromAsar(asarPath);
    if (appBundle) {
        const plistPath = path.join(appBundle, 'Contents', 'Info.plist');
        const plistBakPath = `${plistPath}${BACKUP_SUFFIX}`;
        if (fs.existsSync(plistPath) && !fs.existsSync(plistBakPath)) {
            atomicCopyFile(plistPath, plistBakPath);
            plistBackedUp = true;
        }
    }

    return { asarBackedUp, plistBackedUp, skipped: false, asarBakPath };
}

/**
 * 构建目标 ASAR 缓冲区：
 * - 安装时：纯内存剥离旧主题区块后注入最新主题区块，绝不影响汉化与 AGY_CONTEXT_CAPSULE。
 * - 卸载时：先计算纯内存剥离后的 strippedBuf；若专属备份 .agy-themes.orig.bak 存在、未含主题钩子，
 *   且其数据区字节与 strippedBuf 数据区 100% 一致（即安装主题后未叠装其他插件改动），则直接恢复原备份（实现整包 SHA-256 100% 一致）；
 *   否则采用 strippedBuf 精准剥离主题钩子，100% 保护后来安装的上下文胶囊或中文汉化！
 */
function prepareTargetAsarBuffer(asarPath, origBuf, payloadRaw, options) {
    const opts = options || {};
    const isUninstall = Boolean(opts.uninstall);
    const patchedBuf = patchAsarBufferInMemory(origBuf, payloadRaw, opts);

    if (isUninstall && asarPath) {
        const asarBakPath = `${asarPath}${BACKUP_SUFFIX}`;
        if (fs.existsSync(asarBakPath)) {
            const bakStatus = checkAsarStatusFast(asarBakPath);
            if (!bakStatus.error && !bakStatus.installed) {
                try {
                    const bakBuf = fs.readFileSync(asarBakPath);
                    const bakData = getAsarDataSlice(bakBuf);
                    const strippedData = getAsarDataSlice(patchedBuf);
                    if (bakData && strippedData && Buffer.compare(bakData, strippedData) === 0) {
                        return { patchedBuf: bakBuf, restoredFromOrigBak: true };
                    }
                } catch (e) {}
            }
        }
    }

    return { patchedBuf, restoredFromOrigBak: false };
}

function extractPlistAppAsarHash(plistContent) {
    if (typeof plistContent !== 'string' || !plistContent) return '';
    const m = plistContent.match(
        /<key>ElectronAsarIntegrity<\/key>\s*<dict>[\s\S]*?<key>Resources\/app\.asar<\/key>\s*<dict>(?:(?!<\/dict>)[\s\S])*?<key>hash<\/key>\s*<string>([a-fA-F0-9]{64})<\/string>/
    );
    return m ? m[1].toLowerCase() : '';
}

function restoreMacOrigPlistIfMatched(appBundle, restoredAsarBuf) {
    if (!appBundle || !Buffer.isBuffer(restoredAsarBuf)) return false;
    const plistPath = path.join(appBundle, 'Contents', 'Info.plist');
    const plistBakPath = `${plistPath}${BACKUP_SUFFIX}`;
    if (!fs.existsSync(plistBakPath)) return false;
    try {
        const origPlist = fs.readFileSync(plistBakPath, 'utf8');
        const asarHeaderHash = computeAsarHeaderHash(restoredAsarBuf).toLowerCase();
        const origPlistHash = extractPlistAppAsarHash(origPlist);
        if (!origPlistHash || origPlistHash === asarHeaderHash) {
            atomicCopyFile(plistBakPath, plistPath);
            return true;
        }
    } catch (e) {}
    return false;
}

/**
 * 清理本地主题安装器派生文件、网页端扩展导出目录与重启日志（配合 --uninstall --clean）。
 * 注：出于安全考虑，保留用户自定义主题目录 ~/.gemini/tools/agy-themes/ 及偏好文件 ~/.gemini/config/agy-theme-prefs.json。
 */
function cleanLocalThemeArtifacts(realHome) {
    const home = realHome || resolveRealUserHome();
    const toolsDir = path.join(home, '.gemini', 'tools');
    const targets = [
        path.join(toolsDir, WEB_DIR_NAME),
        path.join(toolsDir, RESTART_LOG_NAME),
        path.join(toolsDir, HOT_PAYLOAD_NAME),
        path.join(toolsDir, `${HOT_PAYLOAD_NAME}.bak`),
        path.join(toolsDir, 'install-theme-capsule.js.bak'),
        path.join(toolsDir, 'install-theme-capsule.js')
    ];
    const cleaned = [];
    for (const target of targets) {
        if (fs.existsSync(target)) {
            try {
                fs.rmSync(target, { recursive: true, force: true });
                cleaned.push(target);
            } catch (e) {}
        }
    }
    return cleaned;
}

function shouldUseDetachedDaemon(env, args) {
    const e = env || process.env;
    const a = Array.isArray(args) ? args : [];
    if (a.includes('--no-restart') || a.includes('--sync') || a.includes('--worker') || a.includes('--dry-run')) {
        return false;
    }
    if (a.includes('--schedule') || a.includes('--noop-test')) {
        return true;
    }
    if (
        Boolean(e.VSCODE_PID) ||
        Boolean(e.VSCODE_IPC_HOOK) ||
        Boolean(e.VSCODE_CWD) ||
        Boolean(e.ANTIGRAVITY_CLI && e.ANTIGRAVITY_CLI !== '0') ||
        e.AGY_FORCE_DAEMON === '1' ||
        String(e.TERM_PROGRAM || '').toLowerCase() === 'vscode'
    ) {
        return true;
    }
    return false;
}

function promptRestartConfirmation(options) {
    const opts = options || {};
    const isTTY = typeof opts.isTTY === 'boolean' ? opts.isTTY : Boolean(process.stdin && process.stdin.isTTY);
    const writeFn = typeof opts.write === 'function' ? opts.write : (msg) => process.stdout.write(msg);
    const readLineFn = typeof opts.readLine === 'function' ? opts.readLine : () => {
        const chunks = [];
        const buf = Buffer.alloc(1);
        while (true) {
            let bytes = 0;
            try {
                bytes = fs.readSync(0, buf, 0, 1, null);
            } catch (e) {
                if (e && e.code === 'EAGAIN') {
                    sleepSync(20);
                    continue;
                }
                break;
            }
            if (bytes === 0) break;
            if (buf[0] === 0x0a) break;
            if (buf[0] !== 0x0d) chunks.push(buf[0]);
        }
        return Buffer.from(chunks).toString('utf8');
    };

    if (!isTTY) {
        console.error('[ERROR] 当前处于非交互式终端，无法响应 --confirm 确认提示。若确认继续重启客户端，请追加 --yes 参数重试。');
        return { confirmed: false, exitCode: 1 };
    }

    writeFn('检测到 Antigravity 正在运行，继续操作将重启客户端，是否继续？[Y/n] ');
    const answer = String(readLineFn() || '').trim();
    if (answer.length > 0 && !/^y/i.test(answer)) {
        console.log('[*] 已取消操作，未关闭 Antigravity 客户端。');
        return { confirmed: false, exitCode: 0 };
    }
    return { confirmed: true, exitCode: 0 };
}

function cleanMacElectronCache(realHome) {
    const home = realHome || resolveRealUserHome();
    const appSupportDir = path.join(home, 'Library', 'Application Support', 'Antigravity');
    if (!fs.existsSync(appSupportDir)) return [];

    const cacheDirs = ['Code Cache', 'GPUCache', 'DawnWebGPUCache', 'DawnGraphiteCache'];
    const cleaned = [];
    for (const dirName of cacheDirs) {
        const target = path.join(appSupportDir, dirName);
        if (fs.existsSync(target)) {
            try {
                fs.rmSync(target, { recursive: true, force: true });
                cleaned.push(dirName);
            } catch (e) {}
        }
    }
    return cleaned;
}

function finalizeMacAppBundle(asarPath, patchedBuf, options) {
    const opts = options || {};
    const realHome = opts.realHome || resolveRealUserHome();
    const execFileSyncFn = typeof opts.execFileSync === 'function' ? opts.execFileSync : child_process.execFileSync;
    const existsFn = typeof opts.existsSync === 'function' ? opts.existsSync : fs.existsSync;
    const readFileSyncFn = typeof opts.readFileSync === 'function' ? opts.readFileSync : fs.readFileSync;
    const writeFileSyncFn = typeof opts.writeFileSync === 'function' ? opts.writeFileSync : fs.writeFileSync;

    const appBundle = opts.appBundle !== undefined ? opts.appBundle : resolveMacAppBundleFromAsar(asarPath);
    const asarBytes = Buffer.isBuffer(patchedBuf) ? patchedBuf : readFileSyncFn(asarPath);
    const headerHash = computeAsarHeaderHash(asarBytes);

    let plistUpdated = false;
    if (appBundle) {
        const plistPath = path.join(appBundle, 'Contents', 'Info.plist');
        if (existsFn(plistPath)) {
            let plistContent = '';
            try {
                plistContent = readFileSyncFn(plistPath, 'utf8');
            } catch (e) {}

            if (plistContent && plistContent.includes('ElectronAsarIntegrity')) {
                const nextContent = updatePlistAsarIntegrity(plistContent, headerHash);
                const regexMatched = nextContent !== plistContent || nextContent.includes(headerHash);
                if (nextContent !== plistContent) {
                    writeFileSyncFn(plistPath, nextContent, 'utf8');
                    plistUpdated = true;
                } else if (!regexMatched && existsFn('/usr/libexec/PlistBuddy')) {
                    try {
                        execFileSyncFn('/usr/libexec/PlistBuddy', ['-c', `Set :ElectronAsarIntegrity:Resources/app.asar:hash ${headerHash}`, plistPath], { stdio: 'ignore' });
                        plistUpdated = true;
                    } catch (e) {}
                }
            } else if (existsFn('/usr/libexec/PlistBuddy')) {
                try {
                    execFileSyncFn('/usr/libexec/PlistBuddy', ['-c', `Set :ElectronAsarIntegrity:Resources/app.asar:hash ${headerHash}`, plistPath], { stdio: 'ignore' });
                    plistUpdated = true;
                } catch (e) {}
            }
        }
    }

    const cleanedCaches = cleanMacElectronCache(realHome);

    let codesigned = false;
    if (appBundle && existsFn(appBundle)) {
        try {
            execFileSyncFn('xattr', ['-cr', appBundle], { stdio: 'ignore' });
        } catch (e) {}
        const targetArch = opts.arch || '';
        let signedByArch = false;
        if (targetArch === 'arm64' && existsFn('/usr/bin/arch')) {
            try {
                execFileSyncFn('/usr/bin/arch', ['-arm64', 'codesign', '--force', '--deep', '--sign', '-', appBundle], { stdio: 'pipe' });
                codesigned = true;
                signedByArch = true;
            } catch (eArch) {}
        }
        if (!signedByArch) {
            try {
                execFileSyncFn('codesign', ['--force', '--deep', '--sign', '-', appBundle], { stdio: 'pipe' });
                codesigned = true;
            } catch (err) {
                const detail = err && err.stderr ? String(err.stderr) : (err && err.message ? err.message : String(err));
                console.warn(`[警告] macOS Ad-hoc 重签名失败，可能导致客户端无法启动: ${detail}`);
            }
        }
    }

    return { headerHash, plistUpdated, cleanedCaches, codesigned, appBundle };
}

function executeMacDaemonRestartStep(asarPath, payloadRaw, options) {
    const opts = options || {};
    const effectiveArch = opts.effectiveArch || 'auto';
    const realHome = opts.realHome || resolveRealUserHome();
    const isEmbedOnly = Boolean(opts.embedOnly);
    const isUninstall = Boolean(opts.uninstall);
    const waitMs = typeof opts.waitMs === 'number' ? opts.waitMs : 3000;
    const appendLog = typeof opts.appendLog === 'function' ? opts.appendLog : () => {};
    const sleepFn = typeof opts.sleep === 'function' ? opts.sleep : sleepSync;
    const readFileSyncFn = typeof opts.readFileSync === 'function' ? opts.readFileSync : fs.readFileSync;
    const stopFn = typeof opts.stopApp === 'function' ? opts.stopApp : stopMacAntigravityForRestart;
    const backupFn = typeof opts.backupBundle === 'function' ? opts.backupBundle : backupOriginalBundleFiles;
    const writeFn = typeof opts.writeAsar === 'function' ? opts.writeAsar : writeAsarAtomic;
    const finalizeFn = typeof opts.finalizeBundle === 'function' ? opts.finalizeBundle : finalizeMacAppBundle;
    const startFn = typeof opts.startApp === 'function' ? opts.startApp : startMacAntigravityApp;
    const appBundle = opts.appBundle !== undefined ? opts.appBundle : resolveMacAppBundleFromAsar(asarPath);

    let origBuf = null;
    let patchedBuf = null;
    let restoredFromOrigBak = false;
    let elapsedMs = 0;

    try {
        const t0 = Date.now();
        origBuf = readFileSyncFn(asarPath);
        const prep = prepareTargetAsarBuffer(asarPath, origBuf, payloadRaw, {
            embedOnly: isEmbedOnly,
            uninstall: isUninstall,
            externalThemes: opts.externalThemes,
            themesDir: opts.themesDir
        });
        patchedBuf = prep.patchedBuf;
        restoredFromOrigBak = prep.restoredFromOrigBak;
        computeAsarHeaderHash(patchedBuf);
        elapsedMs = Date.now() - t0;
    } catch (prepErr) {
        appendLog('ERROR validating patch before stopping Antigravity: ' + (prepErr && prepErr.message ? prepErr.message : String(prepErr)));
        return { ok: false, stopped: false, relaunched: false, error: prepErr };
    }

    appendLog(`Sleeping ${waitMs}ms before closing Antigravity on macOS ${effectiveArch}...`);
    if (waitMs > 0) sleepFn(waitMs);

    appendLog('Stopping Antigravity gracefully (SIGTERM then cleanup)...');
    stopFn();

    let relaunched = false;
    try {
        if (!isUninstall) {
            backupFn(asarPath, { uninstall: false, appBundle });
        }
        writeFn(asarPath, patchedBuf);
        if (isUninstall && restoredFromOrigBak && appBundle) {
            restoreMacOrigPlistIfMatched(appBundle, patchedBuf);
        }
        const macRes = finalizeFn(asarPath, patchedBuf, { realHome, arch: effectiveArch, appBundle });
        appendLog(
            `Patched app.asar (macOS ${effectiveArch}) atomically in ${elapsedMs}ms (${origBuf.length} -> ${patchedBuf.length} bytes), ` +
            `plistUpdated=${macRes.plistUpdated}, codesigned=${macRes.codesigned}, caches=${(macRes.cleanedCaches || []).length}`
        );
        const targetBundle = (macRes && macRes.appBundle) || appBundle;
        if (targetBundle) {
            relaunched = Boolean(startFn(targetBundle));
            appendLog(`Relaunched macOS appBundle=${targetBundle}, ok=${relaunched}`);
        }
        return { ok: true, stopped: true, relaunched, restoredFromOrigBak };
    } catch (err) {
        appendLog('ERROR in macOS daemon-restart: ' + (err && err.message ? err.message : String(err)));
        if (appBundle && !relaunched) {
            try {
                relaunched = Boolean(startFn(appBundle));
                appendLog(`Fallback relaunch after error appBundle=${appBundle}, ok=${relaunched}`);
            } catch (relaunchErr) {
                appendLog('Fallback relaunch failed: ' + (relaunchErr && relaunchErr.message ? relaunchErr.message : String(relaunchErr)));
            }
        }
        return { ok: false, stopped: true, relaunched, error: err };
    }
}

function main() {
    const args = process.argv.slice(2);

    const cliValidation = validateCliArgs(args);
    if (!cliValidation.ok) {
        console.error(cliValidation.message);
        process.exitCode = cliValidation.exitCode || 2;
        return;
    }

    if (args.includes('--help') || args.includes('-h')) {
        console.log(`Antigravity Themes 跨平台安装器 v${INSTALLER_VERSION}`);
        console.log('用法: node install-theme-capsule.js [--check | --ensure | --uninstall [--clean] | --web-only | --worker | --no-restart | --dry-run | --embed-only | --confirm | --yes | --asar <path> | --install-dir <path> | --payload <path> | --themes-dir <path> | --arch <arm64|intel>]');
        console.log('参数说明:');
        console.log('  --check              极速只读巡检 app.asar 主题钩子、主载荷与外部主题综合指纹及共存状态 (<5ms)');
        console.log('  --ensure             智能自愈：校验主载荷 + 外部主题目录综合指纹，无变更免重启跳过；增删改自定义主题或载荷过期时 20ms 自动快刷内嵌');
        console.log('  --worker             静默工作模式：跳过网页扩展导出与自动重启（适合编排与沙箱测试）');
        console.log('  --no-restart         仅原地修补 app.asar，绝不关闭、强杀或重启 Antigravity 客户端');
        console.log('  --confirm            关闭运行中的客户端前交互确认（配合 --yes / -y 可免交互放行）');
        console.log('  --uninstall          精准剥离主题钩子（不伤汉化与上下文胶囊）并按条件无损恢复备份');
        console.log('  --clean              配合 --uninstall 清理本地工具脚本与网页端导出目录（保留自定义主题与偏好）');
        console.log('  --web-only           仅导出网页端 Chrome/Edge MV3 扩展与 Tampermonkey 油猴脚本（同步内嵌外部自定义主题）');
        console.log('  --dry-run            在系统临时目录演练内存补丁，不修改真实客户端文件');
        console.log('  --embed-only         纯静态内嵌模式注入（禁用非沙箱运行期磁盘热读，主载荷与外部主题全部静态内嵌）');
        console.log('  --asar <path>        显式指定 app.asar 文件或安装目录路径（沙箱测试必备）');
        console.log('  --install-dir <path> 显式指定客户端安装根目录或 macOS .app 包路径');
        console.log('  --payload <path>     显式指定 theme-capsule-payload.js 文件路径');
        console.log('  --themes-dir <path>  显式指定外部自定义主题目录（默认 ~/.gemini/tools/agy-themes，适合隔离测试）');
        console.log('  --arch <arm64|intel> 指定 macOS 目标架构校验与签名模式 (arm64 | intel | auto)');
        console.log('说明: Antigravity 2.0 主窗口启用 Electron preload 沙箱 (sandbox: true)，安装器会在 Node 端将外部主题静态内嵌进 preload；增删改自定义主题后运行 --ensure 即可刷新同步。');
        return;
    }

    const isDryRun = args.includes('--dry-run');
    const isSchedule = args.includes('--schedule');
    const isWorker = args.includes('--worker');
    const isDaemonRestart = args.includes('--daemon-restart');
    const isNoopTest = args.includes('--noop-test');
    const isSync = args.includes('--sync');
    const isWebOnly = args.includes('--web-only');
    const isCheck = args.includes('--check');
    const isEnsure = args.includes('--ensure');
    const isEmbedOnly = args.includes('--embed-only');
    const isUninstall = args.includes('--uninstall');
    const isNoRestart = args.includes('--no-restart');
    const isConfirm = args.includes('--confirm');
    const isYes = args.includes('--yes') || args.includes('-y');
    const isClean = args.includes('--clean');

    const customAsarArg = parseAsarArg(args);
    const customPayloadArg = parsePayloadArg(args);
    const customThemesDirArg = parseThemesDirArg(args);
    const runIdArg = parseRunIdArg(args);

    const parsedArch = parseArchArg(args);
    let requestedArch = 'auto';
    try {
        requestedArch = normalizeMacArch(parsedArch.raw);
    } catch (archErr) {
        console.error(archErr && archErr.message ? archErr.message : String(archErr));
        process.exitCode = (archErr && archErr.exitCode) || 2;
        return;
    }

    const realHome = resolveRealUserHome();
    const themesDir = resolveExternalThemesDir({ themesDir: customThemesDirArg, realHome });
    const externalThemes = (isUninstall || isNoopTest) ? [] : scanExternalThemeFiles(themesDir);

    const checkArchCompatOrFail = (asarPath) => {
        if (!asarPath) return { ok: true, effectiveArch: requestedArch };
        const appBundle = resolveMacAppBundleFromAsar(asarPath);
        if (process.platform === 'darwin') {
            const hostCanArm64 = detectHostCanArm64();
            const appBinaryArch = appBundle ? detectAppBundleBinaryArch(appBundle) : 'unknown';
            const compat = validateMacArchCompatibility(requestedArch, hostCanArm64, appBinaryArch);
            if (!compat.ok) return compat;
            return { ok: true, effectiveArch: compat.effectiveArch, appBinaryArch };
        }
        return { ok: true, effectiveArch: requestedArch, appBinaryArch: 'unknown' };
    };

    // 1. 极速只读巡检模式 (--check)
    if (isCheck) {
        const asarPath = findAsarPath(customAsarArg, { realHome });
        const compat = checkArchCompatOrFail(asarPath);
        if (!compat.ok) {
            console.error(compat.reason);
            process.exitCode = 1;
            return;
        }
        const checkPayloadPath = resolvePayloadPath(customPayloadArg, { realHome });
        const expectedRaw = checkPayloadPath ? fs.readFileSync(checkPayloadPath, 'utf8') : '';
        const localVer = extractThemeVersionFromText(expectedRaw);
        const status = checkAsarStatusFast(asarPath, expectedRaw, { externalThemes, themesDir });
        const archSuffix = (process.platform === 'darwin' || requestedArch !== 'auto')
            ? ` | 架构: macOS ${compat.effectiveArch}`
            : '';
        const coexistFlags = [];
        if (status.hasContextCapsule) coexistFlags.push('上下文胶囊');
        if (status.hasChineseLocalization) coexistFlags.push('中文汉化');
        const coexistPart = coexistFlags.length > 0 ? ` | 共存检测: ${coexistFlags.join('+')}` : '';

        if (status.installed) {
            const verPart = status.embeddedVersion ? ` | 包内版本: v${status.embeddedVersion}` : '';
            const syncPart = status.payloadMatched === true
                ? ' | 内置载荷: 最新'
                : (status.payloadMatched === false
                    ? ` | 内置载荷: 已过期(本地 v${localVer || '?'} ≠ 包内 v${status.embeddedVersion || '?'}，请跑 --ensure 更新)`
                    : '');
            const embeddedCntText = status.embeddedExtCount === null ? '旧版无指纹' : `${status.embeddedExtCount} 套`;
            const extPart = status.extThemesMatched === true
                ? ` | 外部主题: 已内嵌 ${status.embeddedExtCount || 0} 套(已同步)`
                : ` | 外部主题: 已变更/需刷新(包内 ${embeddedCntText} -> 目录 ${externalThemes.length} 套，请跑 --ensure 同步)`;
            const modeLabel = status.hotReloadCapable ? '沙箱静态内嵌+兼容热读' : '纯静态内嵌';
            const needsRefresh =
                status.payloadMatched === false ||
                status.extThemesMatched === false ||
                status.bundleMatched === false;
            if (needsRefresh) {
                console.log(`[OUTDATED] app.asar 已挂载主题胶囊钩子但指纹需刷新 | 模式: ${modeLabel} | 本地桥: ${status.hasBridge ? '已就绪' : '无'}${verPart}${syncPart}${extPart}${coexistPart}${archSuffix} | 巡检耗时: ${status.elapsedMs}ms | 路径: ${asarPath}`);
                process.exitCode = 1;
            } else {
                console.log(`[INSTALLED] app.asar 已挂载主题胶囊钩子 | 模式: ${modeLabel} | 本地桥: ${status.hasBridge ? '已就绪' : '无'}${verPart}${syncPart}${extPart}${coexistPart}${archSuffix} | 巡检耗时: ${status.elapsedMs}ms | 路径: ${asarPath}`);
            }
        } else {
            console.log(`[MISSING] app.asar 尚未挂载主题胶囊钩子${coexistPart}${archSuffix} | 巡检耗时: ${status.elapsedMs}ms | 路径: ${asarPath}`);
            process.exitCode = 1;
        }
        return;
    }

    const needPayload = (!isUninstall || isWebOnly) && !isNoopTest;
    const payloadPath = needPayload ? resolvePayloadPath(customPayloadArg, { realHome }) : '';
    if (needPayload && !payloadPath) {
        throw new Error(
            '未找到主题胶囊载荷文件 (dist/theme-capsule-payload.js 或 ~/.gemini/tools/theme-capsule-payload.js)。' +
            '若在源码仓库运行，请先执行: npm run build'
        );
    }
    const payloadRaw = needPayload ? fs.readFileSync(payloadPath, 'utf8') : '';

    // 1.2 仅导出网页端适配器模式 (--web-only)
    if (isWebOnly) {
        try {
            exportWebAdapters(payloadRaw, { realHome, themesDir, externalThemes, strict: true });
        } catch (e) {
            process.exitCode = 1;
        }
        return;
    }

    // 1.5 独立后台守护重启子进程 (--daemon-restart)
    if (isDaemonRestart) {
        if (process.platform !== 'win32') {
            try { process.on('SIGHUP', () => {}); } catch (e) {}
        }

        const geminiDir = path.join(realHome, '.gemini');
        const toolsDir = path.join(geminiDir, 'tools');
        const geminiExisted = fs.existsSync(geminiDir);
        const toolsExisted = fs.existsSync(toolsDir);
        const logFile = path.join(toolsDir, RESTART_LOG_NAME);
        const eol = process.platform === 'win32' ? '\r\n' : '\n';
        const tag = process.platform === 'darwin'
            ? 'Mac-Daemon'
            : (process.platform === 'linux' ? 'Linux-Daemon' : 'Explorer-Daemon');
        const appendLog = (msg) => {
            const ts = new Date().toTimeString().slice(0, 8);
            try { fs.appendFileSync(logFile, `[${ts}] [${tag}] ${msg}${eol}`, 'utf8'); } catch (e) {}
        };
        try {
            fs.mkdirSync(path.dirname(logFile), { recursive: true });
            const ts0 = new Date().toTimeString().slice(0, 8);
            fs.writeFileSync(logFile, `[${ts0}] [${tag}] Handshake OK (runId=${runIdArg || 'manual'}, pid=${process.pid}, ppid=${process.ppid})${eol}`, 'utf8');
            restoreRealUserOwnership(!geminiExisted ? geminiDir : (!toolsExisted ? toolsDir : logFile));
        } catch (e) {}

        if (isNoopTest) {
            appendLog('Noop test finished without touching Antigravity.');
            restoreRealUserOwnership(logFile);
            return;
        }

        const asarPath = findAsarPath(customAsarArg, { realHome });

        if (process.platform === 'darwin') {
            const compat = checkArchCompatOrFail(asarPath);
            if (!compat.ok) {
                appendLog('Arch compatibility check failed: ' + compat.reason);
                restoreRealUserOwnership(logFile);
                return;
            }
            executeMacDaemonRestartStep(asarPath, payloadRaw, {
                effectiveArch: compat.effectiveArch,
                realHome,
                embedOnly: isEmbedOnly,
                uninstall: isUninstall,
                externalThemes,
                themesDir,
                waitMs: 3000,
                appendLog
            });
            if (isUninstall && isClean) {
                cleanLocalThemeArtifacts(realHome);
                return;
            }
            restoreRealUserOwnership(logFile);
            return;
        }

        if (process.platform === 'linux') {
            let origBuf = null;
            let patchedBuf = null;
            let elapsedMs = 0;
            try {
                const t0 = Date.now();
                origBuf = fs.readFileSync(asarPath);
                const prep = prepareTargetAsarBuffer(asarPath, origBuf, payloadRaw, {
                    embedOnly: isEmbedOnly,
                    uninstall: isUninstall,
                    externalThemes,
                    themesDir
                });
                patchedBuf = prep.patchedBuf;
                computeAsarHeaderHash(patchedBuf);
                elapsedMs = Date.now() - t0;
            } catch (prepErr) {
                appendLog('ERROR validating patch on Linux before stopping app: ' + (prepErr && prepErr.message ? prepErr.message : String(prepErr)));
                restoreRealUserOwnership(logFile);
                return;
            }

            appendLog('Sleeping 3000ms before closing Antigravity on Linux...');
            sleepSync(3000);

            appendLog('Stopping Antigravity on Linux (pkill -TERM -x antigravity)...');
            stopLinuxAntigravityForRestart();

            let relaunched = false;
            try {
                if (!isUninstall) {
                    backupOriginalBundleFiles(asarPath, { uninstall: false });
                }
                writeAsarAtomic(asarPath, patchedBuf);
                appendLog(`Patched app.asar (Linux) atomically in ${elapsedMs}ms (${origBuf.length} -> ${patchedBuf.length} bytes, extThemes=${externalThemes.length}).`);
                relaunched = startLinuxAntigravityApp(asarPath);
                appendLog(`Relaunched Linux Antigravity ok=${relaunched}`);
            } catch (err) {
                appendLog('ERROR in Linux daemon-restart: ' + (err && err.message ? err.message : String(err)));
                if (!relaunched) {
                    const fallbackOk = startLinuxAntigravityApp(asarPath);
                    appendLog(`Fallback relaunch on Linux ok=${fallbackOk}`);
                }
            }
            if (isUninstall && isClean) {
                cleanLocalThemeArtifacts(realHome);
                return;
            }
            restoreRealUserOwnership(logFile);
            return;
        }

        const agyExe = path.join(path.dirname(path.dirname(asarPath)), 'Antigravity.exe');
        const agyDir = path.dirname(agyExe);

        try {
            const preBuf = fs.readFileSync(asarPath);
            const prePrep = prepareTargetAsarBuffer(asarPath, preBuf, payloadRaw, {
                embedOnly: isEmbedOnly,
                uninstall: isUninstall,
                externalThemes,
                themesDir
            });
            computeAsarHeaderHash(prePrep.patchedBuf);
        } catch (preErr) {
            const code = preErr && preErr.code ? String(preErr.code) : '';
            if (code !== 'EBUSY' && code !== 'EPERM' && code !== 'EACCES') {
                appendLog('ERROR pre-validating app.asar before stopping Antigravity.exe: ' + (preErr && preErr.message ? preErr.message : String(preErr)));
                return;
            }
        }

        appendLog('Sleeping 3000ms before closing Antigravity.exe...');
        sleepSync(3000);

        appendLog('Stopping Antigravity.exe...');
        for (let i = 0; i < 24; i++) {
            try { child_process.execSync('taskkill /F /IM Antigravity.exe /T >nul 2>nul', { stdio: 'ignore', windowsHide: true }); } catch (e) {}
            if (!isAntigravityRunning()) break;
            sleepSync(250);
        }
        sleepSync(800);

        try {
            const t0 = Date.now();
            const origBuf = fs.readFileSync(asarPath);
            const prep = prepareTargetAsarBuffer(asarPath, origBuf, payloadRaw, {
                embedOnly: isEmbedOnly,
                uninstall: isUninstall,
                externalThemes,
                themesDir
            });
            const patchedBuf = prep.patchedBuf;
            const elapsedMs = Date.now() - t0;
            if (!isUninstall) {
                try { backupOriginalBundleFiles(asarPath, { uninstall: false }); } catch (bakErr) {}
            }
            let writeOk = false;
            let lastErr = null;
            for (let attempt = 1; attempt <= 15; attempt++) {
                try {
                    writeAsarAtomic(asarPath, patchedBuf);
                    writeOk = true;
                    break;
                } catch (err) {
                    lastErr = err;
                    try { child_process.execSync('taskkill /F /IM Antigravity.exe /T >nul 2>nul', { stdio: 'ignore', windowsHide: true }); } catch (e2) {}
                    sleepSync(400);
                }
            }
            if (!writeOk) {
                appendLog('ERROR writing app.asar: ' + (lastErr && lastErr.message));
            } else {
                appendLog(`Patched app.asar OK in ${elapsedMs}ms (${origBuf.length} -> ${patchedBuf.length} bytes, extThemes=${externalThemes.length}).`);
            }
        } catch (patchErr) {
            appendLog('ERROR patching app.asar: ' + (patchErr && patchErr.message));
        }

        sleepSync(300);
        const cleanEnv = Object.assign({}, process.env);
        delete cleanEnv.ELECTRON_RUN_AS_NODE;
        delete cleanEnv.ELECTRON_NO_ATTACH_CONSOLE;
        delete cleanEnv.NODE_OPTIONS;
        delete cleanEnv.VSCODE_IPC_HOOK;
        delete cleanEnv.VSCODE_NLS_CONFIG;

        if (fs.existsSync(agyExe)) {
            appendLog('Launching Antigravity.exe (Stage 1: direct detached spawn under Explorer token)...');
            try {
                const c1 = child_process.spawn(agyExe, [], {
                    cwd: agyDir,
                    detached: true,
                    stdio: 'ignore',
                    windowsHide: false,
                    env: cleanEnv
                });
                c1.unref();
            } catch (e1) {
                appendLog('Stage 1 spawn error: ' + e1.message);
            }
            sleepSync(1800);
            if (isAntigravityRunning()) {
                sleepSync(1000);
            }
            if (!isAntigravityRunning()) {
                appendLog('Stage 1 not alive, trying Stage 2 (explorer.exe shell)...');
                try {
                    const c2 = child_process.spawn('explorer.exe', [agyExe], {
                        cwd: agyDir,
                        detached: true,
                        stdio: 'ignore',
                        env: cleanEnv
                    });
                    c2.unref();
                } catch (e2) {
                    appendLog('Stage 2 spawn error: ' + e2.message);
                }
                sleepSync(2000);
            }
        }
        appendLog('Restart sequence finished. isRunning=' + isAntigravityRunning());
        if (isUninstall && isClean) {
            cleanLocalThemeArtifacts(realHome);
        }
        return;
    }

    const asarPath = isNoopTest ? '' : findAsarPath(customAsarArg, { realHome });
    const agyExe = (asarPath && process.platform === 'win32')
        ? path.join(path.dirname(path.dirname(asarPath)), 'Antigravity.exe')
        : '';

    let effectiveArch = requestedArch;
    if (!isNoopTest && !isDryRun && process.platform === 'darwin') {
        const compat = checkArchCompatOrFail(asarPath);
        if (!compat.ok) {
            console.error(compat.reason);
            process.exitCode = 1;
            return;
        }
        effectiveArch = compat.effectiveArch;
    }

    // 2. 免打扰智能自愈模式 (--ensure)
    if (isEnsure && !isEmbedOnly && !isUninstall && !isNoopTest) {
        const status = checkAsarStatusFast(asarPath, payloadRaw, { externalThemes, themesDir });
        const localVer = extractThemeVersionFromText(payloadRaw);
        if (
            status.installed &&
            status.hotReloadCapable &&
            status.payloadMatched === true &&
            status.extThemesMatched === true &&
            status.bundleMatched === true
        ) {
            if (!isWorker && !isDryRun && !isNoRestart) {
                syncHotReloadAssets(payloadRaw, { realHome, themesDir });
                exportWebAdapters(payloadRaw, { realHome, themesDir, externalThemes });
            }
            const archNote = process.platform === 'darwin' ? ` [macOS ${effectiveArch}]` : '';
            const extNote = externalThemes.length > 0 ? `，已同步静态内嵌 ${externalThemes.length} 套外部主题` : '';
            console.log(`[√] 极速巡检通过 (${status.elapsedMs}ms)${archNote}：app.asar 已同步最新主题胶囊载荷 (v${status.embeddedVersion || localVer || INSTALLER_VERSION}${extNote})，无需重启客户端。`);
            return;
        }
        if (status.installed && status.payloadMatched === false && status.extThemesMatched === false) {
            const embCnt = status.embeddedExtCount === null ? '旧版无指纹' : `${status.embeddedExtCount} 套`;
            console.log(`[*] 检测到主载荷与外部主题目录均有变更 (包内 v${status.embeddedVersion || '未知'}/${embCnt} -> 本地 v${localVer || '未知'}/${externalThemes.length} 套)，正在自动 20ms 快刷内嵌 app.asar...`);
        } else if (status.installed && status.extThemesMatched === false) {
            const embCnt = status.embeddedExtCount === null ? '旧版无指纹' : `${status.embeddedExtCount} 套`;
            console.log(`[*] 检测到外部自定义主题目录变更 (包内 ${embCnt} -> 当前目录 ${externalThemes.length} 套，指纹需刷新)，正在自动 20ms 快刷内嵌 app.asar...`);
        } else if (status.installed && status.payloadMatched === false) {
            console.log(`[*] 检测到 app.asar 内置主题载荷已过期 (包内 v${status.embeddedVersion || '未知'} -> 本地 v${localVer || '未知'})，正在自动更新 app.asar...`);
        } else {
            console.log(`[*] 检测到 app.asar 未安装最新主题胶囊钩子 (installed=${status.installed}, hotReload=${status.hotReloadCapable})，正在自动补齐...`);
        }
    }

    // 2.5 macOS 写权限前置预检
    if (!isDryRun && !isNoopTest && process.platform === 'darwin') {
        ensureMacWritePermissionIfNeeded(asarPath);
    }

    // 2.6 可选交互确认 (--confirm)
    if (isConfirm && !isYes && !isDryRun && !isNoopTest && !isWorker && !isNoRestart && !isDaemonRestart && isTargetAntigravityRunning(asarPath)) {
        const confirmRes = promptRestartConfirmation();
        if (!confirmRes.confirmed) {
            process.exitCode = confirmRes.exitCode;
            return;
        }
    }

    // 2.7 同步载荷副本、确保自定义主题目录并导出网页端适配器
    if (!isWorker && !isNoRestart && !isUninstall && !isNoopTest && !isDryRun) {
        syncHotReloadAssets(payloadRaw, { realHome, themesDir });
        exportWebAdapters(payloadRaw, { realHome, themesDir, externalThemes });
    }

    // 3. 守护进程重启通路
    if (
        !isDryRun &&
        !isWorker &&
        !isNoRestart &&
        !isSync &&
        shouldUseDetachedDaemon(process.env, args) &&
        (isSchedule || isNoopTest || isTargetAntigravityRunning(asarPath))
    ) {
        const toolsDir = path.join(realHome, '.gemini', 'tools');
        const logFile = path.join(toolsDir, RESTART_LOG_NAME);
        const runId = Date.now() + '_' + Math.random().toString(36).slice(2, 8);

        const waitForHandshake = (maxWaitMs) => {
            const steps = Math.max(1, Math.ceil(maxWaitMs / 150));
            for (let w = 0; w < steps; w++) {
                sleepSync(150);
                try {
                    if (fs.existsSync(logFile)) {
                        const txt = fs.readFileSync(logFile, 'utf8');
                        if (txt.includes(runId)) return true;
                    }
                } catch (e) {}
            }
            return false;
        };

        if (process.platform === 'win32') {
            const daemonArgList = [
                `"${__filename}"`,
                '--daemon-restart',
                '--run-id',
                runId
            ];
            if (isNoopTest) daemonArgList.push('--noop-test');
            if (isEmbedOnly) daemonArgList.push('--embed-only');
            if (isUninstall) daemonArgList.push('--uninstall');
            if (isClean) daemonArgList.push('--clean');
            if (requestedArch !== 'auto') daemonArgList.push('--arch', requestedArch);
            if (customAsarArg) daemonArgList.push('--asar', `"${customAsarArg}"`);
            if (customPayloadArg) daemonArgList.push('--payload', `"${customPayloadArg}"`);
            if (customThemesDirArg) daemonArgList.push('--themes-dir', `"${customThemesDirArg}"`);
            const daemonArgsStr = daemonArgList.join(' ');

            let launchedChannel = '';

            try {
                const psExplorer = [
                    "$sw = [Activator]::CreateInstance([Type]::GetTypeFromCLSID('9BA05972-F6A8-11CF-A442-00A0C90A8F39'))",
                    '$hwnd = 0',
                    '$desk = $sw.FindWindowSW(0, 0, 8, [ref]$hwnd, 1)',
                    "if ($null -eq $desk) { throw 'Desktop shell window not found' }",
                    "$desk.Document.Application.ShellExecute($env:AGY_EXEC_BIN, $env:AGY_EXEC_ARGS, $env:AGY_EXEC_CWD, 'open', 0)"
                ].join('; ');
                child_process.execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psExplorer], {
                    env: Object.assign({}, process.env, {
                        AGY_EXEC_BIN: process.execPath,
                        AGY_EXEC_ARGS: daemonArgsStr,
                        AGY_EXEC_CWD: realHome
                    }),
                    stdio: 'ignore',
                    windowsHide: true
                });
                if (waitForHandshake(2500)) {
                    launchedChannel = 'Explorer-SWC_DESKTOP';
                }
            } catch (eExp) {}

            if (!launchedChannel) {
                try {
                    const wmiNodeCmd = `"${process.execPath}" ${daemonArgsStr}`;
                    const psWmi = [
                        '$res = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $env:AGY_WMI_CMD }',
                        'if ($res.ReturnValue -ne 0) { throw "WMI Create failed with code $($res.ReturnValue)" }'
                    ].join('; ');
                    child_process.execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psWmi], {
                        env: Object.assign({}, process.env, { AGY_WMI_CMD: wmiNodeCmd }),
                        stdio: 'ignore',
                        windowsHide: true
                    });
                    if (waitForHandshake(2000)) {
                        launchedChannel = 'WMI-Win32_Process';
                    }
                } catch (eWmi) {}
            }

            if (!launchedChannel) {
                throw new Error('独立后台守护进程启动握手超时（可能被本机安全软件拦截），请先手动关闭 Antigravity 后在外部终端运行 node install-theme-capsule.js');
            }

            if (isNoopTest) {
                console.log(`[√] 脱离 Job 守护握手实测通过 (通道: ${launchedChannel}, runId: ${runId})。`);
                return;
            }

            console.log(`[√] 已通过独立后台守护通道 (${launchedChannel}, runId=${runId}) 握手成功：3 秒后将自动关闭 Antigravity、写入主题胶囊钩子并重新打开客户端。`);
            return;
        } else {
            const daemonArgs = [
                __filename,
                '--daemon-restart',
                '--run-id',
                runId
            ];
            if (isNoopTest) daemonArgs.push('--noop-test');
            if (isEmbedOnly) daemonArgs.push('--embed-only');
            if (isUninstall) daemonArgs.push('--uninstall');
            if (isClean) daemonArgs.push('--clean');
            if (requestedArch !== 'auto') daemonArgs.push('--arch', requestedArch);
            if (customAsarArg) daemonArgs.push('--asar', customAsarArg);
            if (customPayloadArg) daemonArgs.push('--payload', customPayloadArg);
            if (customThemesDirArg) daemonArgs.push('--themes-dir', customThemesDirArg);

            const child = child_process.spawn(process.execPath, daemonArgs, {
                cwd: realHome,
                detached: true,
                stdio: 'ignore',
                env: process.env
            });
            child.unref();

            if (!waitForHandshake(3000)) {
                throw new Error('独立后台守护进程启动握手超时，请先手动关闭 Antigravity 后重试。');
            }

            if (isNoopTest) {
                console.log(`[√] 独立后台守护握手实测通过 (通道: Detached-Daemon, runId: ${runId})。`);
                return;
            }

            if (process.platform === 'linux') {
                console.log(`[√] 已通过独立后台守护通道 (Detached-Daemon, Linux, runId=${runId}) 握手成功：3 秒后将平滑关闭 Antigravity、原子更新 app.asar 并重启客户端。`);
            } else {
                const macUninstNote = isUninstall ? '（注：macOS 因系统本地重签名机制，如需恢复 Apple 官方 Developer ID 签名请覆盖安装官方安装包）' : '';
                console.log(`[√] 已通过独立后台守护通道 (Detached-Daemon, macOS ${effectiveArch}, runId=${runId}) 握手成功：3 秒后将优雅关闭 Antigravity、原子更新 app.asar 并重签名重启客户端。${macUninstNote}`);
            }
            return;
        }
    }

    // 4. 内存级修补
    const t0 = Date.now();
    const origBuf = fs.readFileSync(asarPath);
    const patchOpts = {
        embedOnly: isEmbedOnly,
        uninstall: isUninstall,
        externalThemes,
        themesDir
    };
    const prep = isDryRun
        ? { patchedBuf: patchAsarBufferInMemory(origBuf, payloadRaw, patchOpts), restoredFromOrigBak: false }
        : prepareTargetAsarBuffer(asarPath, origBuf, payloadRaw, patchOpts);
    const patchedBuf = prep.patchedBuf;
    const restoredFromOrigBak = prep.restoredFromOrigBak;
    const elapsedMs = Date.now() - t0;

    if (isDryRun) {
        const dryDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-themes-dryrun-'));
        const testOut = path.join(dryDir, 'app.asar');
        fs.writeFileSync(testOut, patchedBuf);
        console.log(`[DryRun 验证通过] 耗时 ${elapsedMs}ms | 原大小: ${origBuf.length} -> 新大小: ${patchedBuf.length} | 外部主题: ${externalThemes.length} 套 | 测试包: ${testOut}`);
        return;
    }

    let wasRunning = isNoRestart ? false : isTargetAntigravityRunning(asarPath);
    if (wasRunning && !isNoRestart) {
        if (process.platform === 'darwin') {
            console.log('[*] 正在优雅关闭 Antigravity 以释放 app.asar...');
            stopMacAntigravityForRestart();
        } else if (process.platform === 'linux') {
            console.log('[*] 正在平滑关闭 Antigravity (Linux) 以释放 app.asar...');
            stopLinuxAntigravityForRestart();
        } else if (process.platform === 'win32') {
            console.log('[*] 正在关闭 Antigravity.exe 以释放 app.asar 文件锁...');
            killAntigravitySync();
            sleepSync(1200);
        }
    }

    if (!isUninstall) {
        backupOriginalBundleFiles(asarPath, { uninstall: false });
    }

    const injectExtNote = externalThemes.length > 0 ? `，已静态内嵌 ${externalThemes.length} 套外部主题` : '';

    if (process.platform === 'darwin') {
        const appBundle = resolveMacAppBundleFromAsar(asarPath);
        writeAsarAtomic(asarPath, patchedBuf);
        if (isUninstall && restoredFromOrigBak && appBundle) {
            restoreMacOrigPlistIfMatched(appBundle, patchedBuf);
        }
        const macRes = finalizeMacAppBundle(asarPath, patchedBuf, { realHome, arch: effectiveArch });
        if (isUninstall) {
            console.log(`[√] 已无损移除主题胶囊钩子 [macOS ${effectiveArch}]: ${asarPath}（耗时 ${elapsedMs}ms，origBak=${restoredFromOrigBak}，codesign=${macRes.codesigned}）。`);
            if (isClean) {
                const cleaned = cleanLocalThemeArtifacts(realHome);
                if (cleaned.length > 0) console.log(`[√] 已清理本地工具产物: ${cleaned.join(', ')}`);
            }
        } else {
            console.log(`[√] Antigravity Themes (v${INSTALLER_VERSION}) 已独立注入 [macOS ${effectiveArch}]: ${asarPath}（耗时 ${elapsedMs}ms${injectExtNote}，codesign=${macRes.codesigned}）。`);
        }
        if (!isWorker && !isNoRestart && wasRunning && macRes.appBundle) {
            startMacAntigravityApp(macRes.appBundle);
            console.log('[√] 已自动重新启动 Antigravity。');
        }
        return;
    }

    if (process.platform === 'linux') {
        writeAsarAtomic(asarPath, patchedBuf);
        if (isUninstall) {
            console.log(`[√] 已无损移除主题胶囊钩子 [Linux]: ${asarPath}（耗时 ${elapsedMs}ms，origBak=${restoredFromOrigBak}）。`);
            if (isClean) {
                const cleaned = cleanLocalThemeArtifacts(realHome);
                if (cleaned.length > 0) console.log(`[√] 已清理本地工具产物: ${cleaned.join(', ')}`);
            }
        } else {
            console.log(`[√] Antigravity Themes (v${INSTALLER_VERSION}) 已独立注入 [Linux]: ${asarPath}（耗时 ${elapsedMs}ms${injectExtNote}）。`);
        }
        if (!isWorker && !isNoRestart && wasRunning) {
            if (startLinuxAntigravityApp(asarPath)) {
                console.log('[√] 已自动重新启动 Antigravity。');
            }
        }
        return;
    }

    // Windows 写入分支：--no-restart 模式下绝不杀进程
    let writeSuccess = false;
    let lastErr = null;
    const maxAttempts = isNoRestart ? 3 : 15;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            writeAsarAtomic(asarPath, patchedBuf);
            writeSuccess = true;
            break;
        } catch (err) {
            lastErr = err;
            if (!isNoRestart && (wasRunning || isTargetAntigravityRunning(asarPath))) {
                wasRunning = true;
                killAntigravitySync();
            }
            if (attempt < maxAttempts) sleepSync(400);
        }
    }
    if (!writeSuccess) {
        throw new Error('写入 app.asar 失败 (请先手动关闭 Antigravity 再重试): ' + (lastErr && lastErr.message));
    }

    if (isUninstall) {
        console.log(`[√] 已无损移除主题胶囊钩子并保留汉化与上下文胶囊: ${asarPath}（耗时 ${elapsedMs}ms，origBak=${restoredFromOrigBak}）。`);
        if (isClean) {
            const cleaned = cleanLocalThemeArtifacts(realHome);
            if (cleaned.length > 0) console.log(`[√] 已清理本地工具产物: ${cleaned.join(', ')}`);
        }
    } else {
        console.log(`[√] Antigravity Themes (v${INSTALLER_VERSION}) 已独立注入: ${asarPath}（耗时 ${elapsedMs}ms${injectExtNote}）。`);
    }

    if (!isWorker && !isNoRestart && wasRunning && agyExe) {
        startAntigravityApp(agyExe);
        console.log('[√] 已自动重新启动 Antigravity。');
    }
}

if (require.main === module) {
    main();
}

module.exports = {
    THEME_CAPSULE_START,
    THEME_CAPSULE_END,
    HOT_LOADER_TAG,
    PAYLOAD_SHA_PREFIX,
    EXT_THEMES_SHA_PREFIX,
    EXT_THEMES_COUNT_PREFIX,
    BUNDLE_SHA_PREFIX,
    MAX_EXT_THEME_FILES,
    MAX_EXT_THEME_BYTES,
    INSTALLER_VERSION,
    WEB_ADAPTER_VERSION,
    BACKUP_SUFFIX,
    HOT_PAYLOAD_NAME,
    WEB_DIR_NAME,
    RESTART_LOG_NAME,
    sleepSync,
    resolveRealUserHome,
    normalizeMacArch,
    detectMachOArchFromFileOutput,
    validateMacArchCompatibility,
    detectHostCanArm64,
    detectAppBundleBinaryArch,
    parseArchArg,
    ensureDarwinPath,
    restoreRealUserOwnership,
    computeIntegrity,
    computeAsarHeaderHash,
    updatePlistAsarIntegrity,
    extractThemeVersionFromText,
    computePayloadSha256,
    resolveExternalThemesDir,
    scanExternalThemeFiles,
    normalizeExternalThemesList,
    computeExternalThemesSha256,
    computeCombinedBundleSha256,
    safeSerializeForPreload,
    buildWebExternalThemesFooter,
    buildThemeCapsuleSnippet,
    checkAsarStatusFast,
    cleanOldThemeCapsuleFromPreload,
    patchAsarBufferInMemory,
    getAsarDataSlice,
    exportWebAdapters,
    syncHotReloadAssets,
    validateCliArgs,
    parseValueArg,
    parseAsarArg,
    parsePayloadArg,
    parseRunIdArg,
    parseThemesDirArg,
    resolvePayloadPath,
    isSkippedMacAppBundlePath,
    resolveAsarFromPath,
    findAsarPath,
    resolveMacAppBundleFromAsar,
    matchMacAntigravityCommOutput,
    isAntigravityRunning,
    isTargetAntigravityRunning,
    stopLinuxAntigravityForRestart,
    startLinuxAntigravityApp,
    startAntigravityApp,
    ensureMacWritePermissionIfNeeded,
    writeAsarAtomic,
    atomicCopyFile,
    backupOriginalBundleFiles,
    prepareTargetAsarBuffer,
    extractPlistAppAsarHash,
    restoreMacOrigPlistIfMatched,
    cleanLocalThemeArtifacts,
    shouldUseDetachedDaemon,
    promptRestartConfirmation,
    cleanMacElectronCache,
    finalizeMacAppBundle,
    executeMacDaemonRestartStep,
    startMacAntigravityApp,
    main
};
