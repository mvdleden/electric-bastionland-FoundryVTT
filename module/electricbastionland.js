// Import Modules
import {ElectricBastionlandActor} from "./actor/actor.js";
import {ElectricBastionlandActorSheet} from "./actor/actor-sheet.js";
import {ElectricBastionlandItem} from "./item/item.js";
import {ElectricBastionlandItemSheet} from "./item/item-sheet.js";
import {CharacterData} from "./data/character-data.js";
import {ItemData} from "./data/item-data.js";

Hooks.once("init", async function () {
    // Define custom Document classes and TypeDataModels
    CONFIG.Actor.documentClass = ElectricBastionlandActor;
    CONFIG.Item.documentClass = ElectricBastionlandItem;
    CONFIG.Actor.dataModels.character = CharacterData;
    CONFIG.Item.dataModels.item = ItemData;

    // Register ApplicationV2 sheets
    const DocumentSheetConfig = foundry.applications.apps.DocumentSheetConfig;
    DocumentSheetConfig.registerSheet(foundry.documents.Actor, "electricbastionland", ElectricBastionlandActorSheet, {
        types: ["character"],
        makeDefault: true,
        label: "EBL.sheets.character"
    });
    DocumentSheetConfig.registerSheet(foundry.documents.Item, "electricbastionland", ElectricBastionlandItemSheet, {
        types: ["item"],
        makeDefault: true,
        label: "EBL.sheets.item"
    });

    game.electricbastionland = {
        apps: {
            ElectricBastionlandActorSheet,
            ElectricBastionlandItemSheet
        },
        data: {
            CharacterData,
            ItemData
        },
        entities: {
            ElectricBastionlandActor,
            ElectricBastionlandItem
        }
    };

    // Handlebars helpers
    Handlebars.registerHelper("concat", function () {
        let outStr = "";
        for (let i = 0; i < arguments.length; i++) {
            if (typeof arguments[i] !== "object") {
                outStr += arguments[i];
            }
        }
        return outStr;
    });

    Handlebars.registerHelper("toLowerCase", function (str) {
        return String(str ?? "").toLowerCase();
    });
});

Hooks.on("renderChatMessageHTML", (_message, html) => {
    const button = html.querySelector('[data-ebl-action="criticalSave"]');
    if (!button) return;

    button.addEventListener("click", async event => {
        event.preventDefault();
        const actorUuid = button.dataset.actorUuid;
        if (!actorUuid) return;
        const resolveUuid = foundry.utils?.fromUuid ?? globalThis.fromUuid;
        const actor = await resolveUuid(actorUuid);
        if (!actor?.isOwner) return;
        await actor.rollAbilitySave("STR", {critical: true});
    });
});
