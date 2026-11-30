#!/usr/bin/env node
'use strict';

const unitSuite = require('./installer.unit.test');
const asarSuite = require('./asar-integration.test');
const engineSuite = require('./engine-and-coexistence.test');
const sandboxExtSuite = require('./sandbox-external-themes.test');

async function main() {
    const suites = [unitSuite, asarSuite, engineSuite, sandboxExtSuite];
    const results = [];
    const t0 = Date.now();

    for (const s of suites) {
        results.push(await s.run());
    }

    const totalPassed = results.reduce((sum, r) => sum + r.passed, 0);
    const totalFailed = results.reduce((sum, r) => sum + r.failed, 0);
    const totalSkipped = results.reduce((sum, r) => sum + r.skipped, 0);
    const elapsed = Date.now() - t0;

    console.log('\n========================================');
    console.log(`ALL SUITES SUMMARY: ${totalPassed} passed, ${totalFailed} failed, ${totalSkipped} skipped (${elapsed}ms)`);
    console.log('========================================');

    if (totalFailed > 0) {
        process.exit(1);
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
