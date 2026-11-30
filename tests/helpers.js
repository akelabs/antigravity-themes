'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const installer = require('../install-theme-capsule');

function sha256Buffer(buf) {
    return crypto.createHash('sha256').update(buf).digest('hex');
}

function sha256File(filePath) {
    return sha256Buffer(fs.readFileSync(filePath));
}

/**
 * 构造符合 Electron ASAR v4 二进制规范的合成测试包。
 * @param {Record<string, string|Buffer>} fileMap 相对路径 (如 'dist/preload.js') -> 内容
 * @returns {Buffer}
 */
function buildSyntheticAsar(fileMap) {
    const root = { files: {} };
    const chunks = [];
    let offset = 0;

    for (const [relPath, content] of Object.entries(fileMap)) {
        const parts = relPath.split('/').filter(Boolean);
        let cur = root;
        for (let i = 0; i < parts.length - 1; i++) {
            const seg = parts[i];
            if (!cur.files[seg]) cur.files[seg] = { files: {} };
            cur = cur.files[seg];
        }
        const leaf = parts[parts.length - 1];
        const buf = Buffer.isBuffer(content) ? content : Buffer.from(String(content), 'utf8');
        cur.files[leaf] = {
            size: buf.length,
            offset: String(offset),
            integrity: installer.computeIntegrity(buf)
        };
        chunks.push(buf);
        offset += buf.length;
    }

    const jsonBuf = Buffer.from(JSON.stringify(root), 'utf8');
    const jsonSize = jsonBuf.length;
    const alignedJsonSize = Math.ceil(jsonSize / 4) * 4;
    const headerSize = 8 + alignedJsonSize;

    const prefix = Buffer.alloc(16 + alignedJsonSize, 0);
    prefix.writeUInt32LE(4, 0);
    prefix.writeUInt32LE(headerSize, 4);
    prefix.writeUInt32LE(headerSize - 4, 8);
    prefix.writeUInt32LE(jsonSize, 12);
    jsonBuf.copy(prefix, 16);

    return Buffer.concat([prefix, ...chunks]);
}

/**
 * 解析 ASAR 缓冲区并读取指定相对路径文件的字节和头部条目。
 */
function readFileFromAsarBuffer(asarBuf, relPath) {
    const headerSize = asarBuf.readUInt32LE(4);
    const jsonSize = asarBuf.readUInt32LE(12);
    const dataOffsetBase = 8 + headerSize;
    const headerObj = JSON.parse(asarBuf.subarray(16, 16 + jsonSize).toString('utf8'));

    const parts = relPath.split('/').filter(Boolean);
    let node = headerObj;
    for (const seg of parts) {
        if (!node || !node.files || !node.files[seg]) return null;
        node = node.files[seg];
    }
    if (node.unpacked || node.offset === undefined) return null;
    const off = Number(node.offset);
    const size = Number(node.size);
    const data = asarBuf.subarray(dataOffsetBase + off, dataOffsetBase + off + size);
    return { entry: node, buffer: data, text: data.toString('utf8') };
}

/**
 * 极简测试套件执行器（零外部依赖）。
 */
function createSuite(suiteName) {
    const cases = [];
    function test(name, fn) {
        cases.push({ name, fn });
    }
    async function run() {
        console.log(`\n=== ${suiteName} ===`);
        let passed = 0;
        let failed = 0;
        let skipped = 0;
        const t0 = Date.now();
        for (const c of cases) {
            const ct0 = Date.now();
            try {
                const res = await c.fn();
                if (res && res.skipped) {
                    skipped++;
                    console.log(`  [SKIP] ${c.name} (${res.reason || 'skipped'})`);
                } else {
                    passed++;
                    console.log(`  [PASS] ${c.name} (${Date.now() - ct0}ms)`);
                }
            } catch (err) {
                failed++;
                console.error(`  [FAIL] ${c.name}: ${err && err.stack ? err.stack : err}`);
            }
        }
        const elapsed = Date.now() - t0;
        console.log(`--- ${suiteName}: ${passed} passed, ${failed} failed, ${skipped} skipped (${elapsed}ms) ---`);
        return { suiteName, passed, failed, skipped, elapsed };
    }
    return { test, run };
}

function getRepoRoot() {
    return path.resolve(__dirname, '..');
}

module.exports = {
    sha256Buffer,
    sha256File,
    buildSyntheticAsar,
    readFileFromAsarBuffer,
    createSuite,
    getRepoRoot
};
