const test = require("node:test");
const assert = require("node:assert/strict");

const { runAllChecks, ADAPTER_KEYS } = require("../tools/pre-e2e-checks.js");

test("pre-E2E checks validate the shipped full catalog and mature browser facades", () => {
    const result = runAllChecks({ quiet: true });
    assert.equal(Object.keys(ADAPTER_KEYS).length, 5);
    assert.deepEqual(result.counts, { CRITICAL: 0, MAJOR: 0, MINOR: 0 });
    assert.equal(result.ok, true);
});
