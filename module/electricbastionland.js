// Import Modules
import {ElectricBastionlandActor} from "./actor/actor.js";
import {ElectricBastionlandActorSheet} from "./actor/actor-sheet.js";
import {ElectricBastionlandItem} from "./item/item.js";
import {ElectricBastionlandItemSheet} from "./item/item-sheet.js";

Hooks.once('init', async function () {
    // Register sheet application classes
    const actors = foundry.documents?.collections?.Actors ?? Actors;
    const items = foundry.documents?.collections?.Items ?? Items;
    const actorSheet = foundry.appv1?.sheets?.ActorSheet ?? ActorSheet;
    const itemSheet = foundry.appv1?.sheets?.ItemSheet ?? ItemSheet;
    actors.unregisterSheet("core", actorSheet);
    actors.registerSheet("electricbastionland", ElectricBastionlandActorSheet, {
        makeDefault: true,
        label: "EBL.sheets.character"
    });
    items.unregisterSheet("core", itemSheet);
    items.registerSheet("electricbastionland", ElectricBastionlandItemSheet, {
        makeDefault: true,
        label: "EBL.sheets.item"
    });

    game.electricbastionland = {
        apps: {
            ElectricBastionlandActorSheet,
            ElectricBastionlandItemSheet
        },
        entities: {
            ElectricBastionlandActor,
            ElectricBastionlandItem,
        }
    };

    // Define custom Entity classes
    CONFIG.Actor.documentClass = ElectricBastionlandActor;
    CONFIG.Item.documentClass = ElectricBastionlandItem;


    // If you need to add Handlebars helpers, here are a few useful examples:
    Handlebars.registerHelper('concat', function () {
        let outStr = '';

        for (var arg in arguments) {
            if (typeof arguments[arg] != 'object') {
                outStr += arguments[arg];
            }
        }

        return outStr;
    });

    Handlebars.registerHelper('toLowerCase', function (str) {
        return str.toLowerCase();
    });

});
