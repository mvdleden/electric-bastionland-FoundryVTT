import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';

const mode = process.argv[2];
const registrations = [];
let init;

class Actor {
    prepareData() {
    }

    getRollData() {
        return this.system;
    }
}

class Item {
}

class ActorSheet {
    constructor(actor) {
        this.actor = actor;
        this.options = this.constructor.defaultOptions;
    }

    static get defaultOptions() {
        return {};
    }

    get template() {
        return this.options.template;
    }

    getData() {
        return {actor: this.actor, editable: true};
    }
}

class ItemSheet {
    constructor(item) {
        this.item = item;
        this.options = this.constructor.defaultOptions;
    }

    static get defaultOptions() {
        return {};
    }

    getData() {
        return {item: this.item, editable: true};
    }
}

const collections = Object.fromEntries(['Actors', 'Items'].map(name => [name, {
    registerSheet: (...args) => registrations.push([name, ...args]),
    unregisterSheet: () => {
    }
}]));
const editor = {enrichHTML: async (content, options) => `${content}:${options.relativeTo.isOwner}`};
let rolls = 0;

class Roll {
    constructor(formula, data) {
        this.formula = formula;
        this.data = data;
        rolls++;
    }

    async roll() {
        return this;
    }

    async render() {
        return 'roll result';
    }

    toMessage(data) {
        return data;
    }
}

const ChatMessage = {getSpeaker: () => ({alias: 'Actor'})};
globalThis.foundry = {utils: {mergeObject: Object.assign}};
if (mode === 'lexical') {
    globalThis.testFoundryClasses = {
        Actor,
        Item,
        ActorSheet,
        ItemSheet, ...collections,
        TextEditor: editor,
        Roll,
        ChatMessage
    };
    runInThisContext('let { Actor, Item, ActorSheet, ItemSheet, Actors, Items, TextEditor, Roll, ChatMessage } = globalThis.testFoundryClasses');
    delete globalThis.testFoundryClasses;
    assert.equal(globalThis.Actor, undefined);
} else if (mode === 'legacy') {
    Object.assign(globalThis, {
        Actor,
        Item,
        ActorSheet,
        ItemSheet, ...collections,
        TextEditor: editor,
        Roll,
        ChatMessage
    });
} else {
    Object.assign(foundry, {
        documents: {Actor, Item, ChatMessage, collections},
        appv1: {sheets: {ActorSheet, ItemSheet}},
        applications: {ux: {TextEditor: editor}},
        dice: {Roll}
    });
}
globalThis.Hooks = {
    once: (_, callback) => {
        init = callback;
    }
};
globalThis.Handlebars = {
    registerHelper() {
    }
};
globalThis.CONFIG = {Actor: {}, Item: {}};
globalThis.game = {};
await import('../module/electricbastionland.js');
await init();
assert.equal(registrations.length, 2);
for (const [collection, scope, sheet, options] of registrations) {
    assert.equal(scope, 'electricbastionland');
    assert.equal(options.makeDefault, true);
    assert.equal(sheet, game.electricbastionland.apps[collection === 'Actors' ? 'ElectricBastionlandActorSheet' : 'ElectricBastionlandItemSheet']);
}
const actor = {
    system: {biography: 'Biography', abilities: {}}, isOwner: true, getRollData() {
        return this.system;
    }
};
const item = {system: {description: 'Description'}, isOwner: false};
const actorSheet = new game.electricbastionland.apps.ElectricBastionlandActorSheet(actor);
const itemSheet = new game.electricbastionland.apps.ElectricBastionlandItemSheet(item);
for (const [sheet, expected] of [[actorSheet, 'system.hp.value'], [itemSheet, 'system.damageFormula']]) {
    assert.match(sheet.template, /^systems\/electricbastionland\/templates\//);
    const template = readFileSync(new URL(`../${sheet.template.replace('systems/electricbastionland/', '')}`, import.meta.url), 'utf8');
    assert.ok(template.includes(`name="${expected}"`), `system template must contain ${expected}`);
}
assert.equal((await actorSheet.getData()).enrichedBiography, 'Biography:true');
assert.equal((await itemSheet.getData()).enrichedDescription, 'Description:false');
const message = await actorSheet._onItemRoll({
    preventDefault() {
    }, currentTarget: {dataset: {roll: '1d6', label: 'Luck'}}
});
assert.equal(rolls, 1);
assert.equal(message.flavor, 'Luck');
