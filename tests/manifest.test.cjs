const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'system.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

function flattenKeys(obj, prefix = '') {
    const keys = [];
    for (const [k, v] of Object.entries(obj)) {
        const key = prefix ? `${prefix}.${k}` : k;
        if (v && typeof v === 'object' && !Array.isArray(v)) {
            keys.push(...flattenKeys(v, key));
        } else {
            keys.push(key);
        }
    }
    return keys.sort();
}

function collectFiles(dir) {
    const out = [];
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...collectFiles(full));
        else out.push(full);
    }
    return out;
}

test('release manifest uses the package version and mvdleden URLs', () => {
    assert.match(pkg.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
    assert.equal(manifest.version, '[version]');
    assert.equal(manifest.compatibility.minimum, '13');
    assert.equal(manifest.compatibility.verified, '14');
    assert.equal(manifest.manifest, 'https://github.com/mvdleden/electric-bastionland-FoundryVTT/releases/latest/download/system.json');
    assert.match(manifest.download, /^https:\/\/github\.com\/mvdleden\/electric-bastionland-FoundryVTT\/releases\/download\/\[version\]\/electric-bastionland-FoundryVTT\.zip$/);
    assert.ok(manifest.download.replaceAll('[version]', pkg.version).includes(`/${pkg.version}/`));
});

test('manifest declares documentTypes and all entry points exist', () => {
    assert.ok(manifest.documentTypes?.Actor?.character, 'Actor.character documentType must be declared');
    assert.ok(manifest.documentTypes?.Item?.item, 'Item.item documentType must be declared');
    const files = [
        ...manifest.esmodules,
        ...manifest.styles,
        ...manifest.languages.map(language => language.path)
    ];
    for (const file of files) {
        assert.ok(fs.statSync(path.join(root, file)).isFile(), `${file} must exist`);
    }
});

test('ability saves succeed on equal to or under the ability score', () => {
    const actorTemplate = fs.readFileSync(path.join(root, 'templates/actor/actor-sheet.hbs'), 'utf8');
    const actorJs = fs.readFileSync(path.join(root, 'module/actor/actor.js'), 'utf8');
    assert.ok(actorTemplate.includes('data-roll="1d20cs<=@abilities.{{ key }}.value"'));
    assert.ok(actorJs.includes('1d20cs<=@abilities.${abilityKey}.value'));
});

test('localization files have valid keys and en.json covers all template/module references', () => {
    const en = new Set(flattenKeys(JSON.parse(fs.readFileSync(path.join(root, 'lang/en.json'), 'utf8'))));
    const ru = new Set(flattenKeys(JSON.parse(fs.readFileSync(path.join(root, 'lang/ru.json'), 'utf8'))));
    for (const key of ru) {
        assert.ok(en.has(key), `ru.json defines unknown key ${key} not present in en.json`);
    }

    const sourceFiles = [
        ...collectFiles(path.join(root, 'module')),
        ...collectFiles(path.join(root, 'templates'))
    ];
    for (const file of sourceFiles) {
        const text = fs.readFileSync(file, 'utf8');
        for (const match of text.matchAll(/EBL\.[a-zA-Z0-9_.]+/g)) {
            const key = match[0];
            if (key.endsWith('.')) continue; // dynamic prefix such as EBL.stats.
            assert.ok(en.has(key), `Missing localization key ${key} referenced in ${path.relative(root, file)}`);
        }
    }
});

test('release workflow packages current system files consistently', () => {
    const workflow = fs.readFileSync(path.join(root, '.github/workflows/build.yml'), 'utf8');
    const archive = path.posix.basename(manifest.download);
    assert.ok(workflow.includes(`zip -r ${archive} `));
    assert.ok(workflow.includes(`system.json ${archive}`));
    assert.ok(!workflow.includes('template.json'), 'workflow should not reference removed template.json');
});
