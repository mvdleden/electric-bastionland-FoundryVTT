const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'system.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

test('release manifest uses the package version in its download URL', () => {
    assert.match(pkg.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
    assert.equal(manifest.version, '[version]');
    assert.equal(manifest.manifest, 'https://github.com/mvdleden/electric-bastionland-FoundryVTT/releases/latest/download/system.json');
    assert.match(manifest.download, /^https:\/\/github\.com\/mvdleden\/electric-bastionland-FoundryVTT\/releases\/download\/\[version\]\/electric-bastionland-FoundryVTT\.zip$/);
    assert.ok(manifest.download.replaceAll('[version]', pkg.version).includes(`/${pkg.version}/`));
});

test('ability saves succeed on equal to or under the ability score', () => {
    const actorTemplate = fs.readFileSync(path.join(root, 'templates/actor/actor-sheet.hbs'), 'utf8');
    assert.ok(actorTemplate.includes('data-roll="1d20cs<=@abilities.{{ key }}.value"'));
});

test('manifest entry points and Foundry template exist', () => {
    const files = [...manifest.esmodules, ...manifest.styles, ...manifest.languages.map(language => language.path), 'template.json'];
    for (const file of files) {
        assert.ok(fs.statSync(path.join(root, file)).isFile(), `${file} must exist`);
    }
});

test('model templates and release archive references are consistent', () => {
    const model = JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
    for (const kind of ['Actor', 'Item']) {
        for (const type of model[kind].types) {
            for (const name of model[kind][type].templates || []) {
                assert.ok(model[kind].templates?.[name], `${kind}.${type} references missing template ${name}`);
            }
        }
    }
    const workflow = fs.readFileSync(path.join(root, '.github/workflows/build.yml'), 'utf8');
    const archive = path.posix.basename(manifest.download);
    assert.ok(workflow.includes(`zip -r ${archive} `));
    assert.ok(workflow.includes(`system.json ${archive}`));
});
