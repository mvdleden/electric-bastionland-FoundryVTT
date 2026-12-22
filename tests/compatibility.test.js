import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

for (const mode of ['v13', 'v14']) {
    test(`AppV2 sheets, TypeDataModels, rolls, and damage mechanics (${mode} API)`, () => {
        const result = spawnSync(process.execPath, ['tests/compatibility-fixture.js', mode], {encoding: 'utf8'});
        assert.equal(result.status, 0, result.stderr || result.stdout);
    });
}
