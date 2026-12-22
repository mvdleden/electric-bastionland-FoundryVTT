import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const mode = process.argv[2] ?? 'v14';
const registrations = [];
const messages = [];
const renderedTemplates = [];
let initHook;

class Field {
    constructor(options = {}) {
        this.options = options;
    }
}

class SchemaField extends Field {
    constructor(fields, options = {}) {
        super(options);
        this.fields = fields;
    }
}

class TypeDataModel {
    constructor(data = {}, {parent = null} = {}) {
        Object.assign(this, data);
        this.parent = parent;
    }
}

class Actor {
    constructor(data = {}) {
        this.id = data.id ?? 'actor-1';
        this.uuid = data.uuid ?? `Actor.${this.id}`;
        this.name = data.name ?? 'Test Explorer';
        this.img = data.img ?? 'icons/svg/mystery-man.svg';
        this.isOwner = data.isOwner ?? true;
        this.items = data.items ?? [];
        this.system = data.system ?? {};
    }

    getRollData() {
        return this.system;
    }

    async update(changes) {
        for (const [path, value] of Object.entries(changes)) {
            const parts = path.split('.');
            let target = this;
            for (let i = 0; i < parts.length - 1; i++) {
                target = target[parts[i]];
            }
            target[parts.at(-1)] = value;
        }
        return this;
    }
}

class Item {
    constructor(data = {}) {
        this.id = data.id ?? 'item-1';
        this.uuid = data.uuid ?? `Item.${this.id}`;
        this.name = data.name ?? 'Industrial Pole';
        this.img = data.img ?? 'icons/svg/item-bag.svg';
        this.isOwner = data.isOwner ?? true;
        this.system = data.system ?? {};
    }
}

class BaseSheetV2 {
    constructor(options = {}) {
        this.document = options.document ?? options;
        this.tabGroups = {};
    }

    get isEditable() {
        return true;
    }

    async _prepareContext() {
        return {editable: this.isEditable};
    }

    _prepareTabs(group) {
        const cfg = this.constructor.TABS?.[group] ?? {tabs: []};
        this.tabGroups[group] ??= cfg.initial;
        return Object.fromEntries(cfg.tabs.map(t => [
            t.id,
            {...t, group, active: this.tabGroups[group] === t.id, cssClass: this.tabGroups[group] === t.id ? 'active' : ''}
        ]));
    }
}

class ActorSheetV2 extends BaseSheetV2 {
    get actor() {
        return this.document;
    }
}

class ItemSheetV2 extends BaseSheetV2 {
    get item() {
        return this.document;
    }
}

const HandlebarsApplicationMixin = Base => class extends Base {};

let nextRollDie = 10;

class Roll {
    constructor(formula, data = {}) {
        this.formula = formula;
        this.data = data;
        this.dice = [];
        this.total = 0;
    }

    async evaluate() {
        const match = this.formula.match(/^1d20cs<=@abilities\.(\w+)\.value$/);
        if (match) {
            const abilityVal = Number(this.data.abilities[match[1]].value);
            const successes = nextRollDie <= abilityVal ? 1 : 0;
            this.dice = [{results: [{result: nextRollDie}], total: successes}];
            this.total = successes;
        } else {
            this.dice = [{results: [{result: nextRollDie}], total: nextRollDie}];
            this.total = nextRollDie;
        }
        return this;
    }

    async getTooltip() {
        return `<div class="dice-tooltip">${this.formula}</div>`;
    }

    async toMessage(messageData) {
        const msg = {...messageData, roll: this};
        messages.push(msg);
        return msg;
    }
}

class ChatMessage {
    static getSpeaker({actor}) {
        return {actor: actor?.id};
    }

    static async create(data) {
        messages.push(data);
        return data;
    }
}

const TextEditor = {
    async enrichHTML(value, options) {
        return `${value}:${Boolean(options?.secrets)}`;
    }
};

const foundry = {
    abstract: {TypeDataModel},
    data: {
        fields: {
            SchemaField,
            StringField: Field,
            HTMLField: Field,
            BooleanField: Field,
            NumberField: Field
        }
    },
    documents: {Actor, Item, ChatMessage},
    dice: {Roll},
    applications: {
        api: {
            HandlebarsApplicationMixin,
            DialogV2: {
                async confirm() { return true; },
                async input() { return {amount: 5, ignoreArmour: false}; },
                async wait() { return 'normal'; }
            }
        },
        apps: {
            DocumentSheetConfig: {
                registerSheet(documentClass, scope, sheetClass, options) {
                    registrations.push([documentClass, scope, sheetClass, options]);
                }
            }
        },
        handlebars: {
            async renderTemplate(path, data) {
                renderedTemplates.push({path, data});
                return `<rendered path="${path}">${JSON.stringify(data)}</rendered>`;
            }
        },
        sheets: {ActorSheetV2, ItemSheetV2},
        ux: {
            TextEditor: mode === 'v13' ? {implementation: TextEditor} : TextEditor
        }
    },
    utils: {
        escapeHTML: s => String(s),
        async fromUuid() { return null; }
    }
};

globalThis.foundry = foundry;
globalThis.Hooks = {
    once: (name, cb) => { if (name === 'init') initHook = cb; },
    on: () => {}
};
globalThis.Handlebars = {registerHelper() {}};
globalThis.CONFIG = {
    Actor: {dataModels: {}},
    Item: {dataModels: {}}
};
globalThis.game = {
    i18n: {
        localize: key => key,
        format: (key, data) => `${key}:${JSON.stringify(data)}`
    }
};

await import('../module/electricbastionland.js');
await initHook();

// 1. Verify sheet and data model registration
assert.equal(registrations.length, 2);
assert.equal(registrations[0][0], Actor);
assert.equal(registrations[0][1], 'electricbastionland');
assert.equal(registrations[0][3].makeDefault, true);
assert.equal(registrations[1][0], Item);
assert.equal(registrations[1][1], 'electricbastionland');
assert.equal(registrations[1][3].makeDefault, true);
assert.equal(CONFIG.Actor.dataModels.character, game.electricbastionland.data.CharacterData);
assert.equal(CONFIG.Item.dataModels.item, game.electricbastionland.data.ItemData);

// 2. Verify templates referenced by AppV2 PARTS exist and contain expected fields
const {ElectricBastionlandActorSheet, ElectricBastionlandItemSheet} = game.electricbastionland.apps;
const actorTemplatePath = ElectricBastionlandActorSheet.PARTS.sheet.template.replace('systems/electricbastionland/', '');
const itemTemplatePath = ElectricBastionlandItemSheet.PARTS.sheet.template.replace('systems/electricbastionland/', '');
const actorTemplate = readFileSync(new URL(`../${actorTemplatePath}`, import.meta.url), 'utf8');
const itemTemplate = readFileSync(new URL(`../${itemTemplatePath}`, import.meta.url), 'utf8');
assert.ok(actorTemplate.includes('name="system.hp.value"'));
assert.ok(!actorTemplate.trimStart().startsWith('<form'), 'AppV2 actor template must not wrap in <form>');
assert.ok(itemTemplate.includes('name="system.damageFormula"'));
assert.ok(!itemTemplate.trimStart().startsWith('<form'), 'AppV2 item template must not wrap in <form>');

// 3. Verify CharacterData derived calculations (armour cap at 3 + bulky quantity counting)
const {CharacterData, ItemData} = game.electricbastionland.data;
assert.ok(CharacterData.defineSchema().abilities);
assert.ok(ItemData.defineSchema().numberOfUses);

const mockActor = {
    items: [
        {system: {equipped: true, armour: 2, bulky: true, quantity: 1}},
        {system: {equipped: true, armour: 2, bulky: false, quantity: 1}},
        {system: {equipped: false, armour: 3, bulky: true, quantity: 2}}
    ]
};
const charData = new CharacterData({
    hp: {value: 6, max: 6},
    abilities: {STR: {value: 10, max: 10}, DEX: {value: 10, max: 10}, CHA: {value: 10, max: 10}}
}, {parent: mockActor});
charData.prepareDerivedData();
assert.equal(charData.armour, 3, 'Equipped armour should be capped at 3');
assert.equal(charData.bulkyCount, 3, 'Bulky count should respect item quantity');
assert.equal(charData.tooBulky, true);
assert.equal(charData.hp.value, 0, 'Carrying >2 bulky items should reduce HP to 0');

// 4. Verify AppV2 sheet context preparation
const actor = new game.electricbastionland.entities.ElectricBastionlandActor({
    system: {
        biography: '<p>Bio</p>',
        armour: 1,
        hp: {value: 4, max: 6},
        abilities: {STR: {value: 10, max: 10}, DEX: {value: 9, max: 10}, CHA: {value: 8, max: 10}}
    },
    items: Object.assign([], {contents: []})
});
const item = new game.electricbastionland.entities.ElectricBastionlandItem({
    isOwner: false,
    system: {description: '<p>Desc</p>', damageFormula: '1d6'}
});
const actorSheet = new ElectricBastionlandActorSheet({document: actor});
const itemSheet = new ElectricBastionlandItemSheet({document: item});
assert.equal((await actorSheet._prepareContext()).enrichedBiography, '<p>Bio</p>:true');
assert.equal((await itemSheet._prepareContext()).enrichedDescription, '<p>Desc</p>:false');

// 5. Verify Ability Save succeeds on equal-to-ability roll
nextRollDie = 10;
await actor.rollAbilitySave('STR');
const saveRender = renderedTemplates.at(-1);
assert.equal(saveRender.path, 'systems/electricbastionland/templates/chat/ability-roll.hbs');
assert.equal(saveRender.data.dieResult, 10);
assert.equal(saveRender.data.target, 10);
assert.equal(saveRender.data.success, true, 'Rolling equal to ability score must succeed');

// 6. Verify Impaired / Normal / Enhanced damage rolls
nextRollDie = 3;
const impairedMsg = await actor.rollDamage('1d8', {itemName: 'Pistol', mode: 'impaired'});
assert.equal(impairedMsg.roll.formula, '1d4');
const enhancedMsg = await actor.rollDamage('1d8', {itemName: 'Pistol', mode: 'enhanced'});
assert.equal(enhancedMsg.roll.formula, '1d12');
const normalMsg = await actor.rollDamage('1d8', {itemName: 'Pistol', mode: 'normal'});
assert.equal(normalMsg.roll.formula, '1d8');

// 7. Verify applyDamage: exact 0 HP triggers Scar
const scarRes = await actor.applyDamage(5); // 5 - 1 armour = 4 damage -> HP 4 -> 0
assert.equal(scarRes.hpDamage, 4);
assert.equal(scarRes.strDamage, 0);
assert.equal(scarRes.scar, true);
assert.equal(scarRes.criticalSaveRequired, false);
assert.equal(actor.system.hp.value, 0);

// 8. Verify applyDamage: spillover to STR triggers Critical Damage Save
const critRes = await actor.applyDamage(4); // 4 - 1 armour = 3 damage -> STR 10 -> 7
assert.equal(critRes.strDamage, 3);
assert.equal(critRes.newStr, 7);
assert.equal(critRes.criticalSaveRequired, true);
assert.equal(critRes.dead, false);

// 9. Verify applyDamage with ignoreArmour reducing STR to 0 triggers Death
const deathRes = await actor.applyDamage(7, {ignoreArmour: true});
assert.equal(deathRes.armour, 0);
assert.equal(deathRes.newStr, 0);
assert.equal(deathRes.dead, true);
assert.equal(deathRes.criticalSaveRequired, false);
