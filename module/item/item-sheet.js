const {HandlebarsApplicationMixin} = foundry.applications.api;
const {ItemSheetV2} = foundry.applications.sheets;

/**
 * ApplicationV2 Item Sheet for Electric Bastionland.
 */
export class ElectricBastionlandItemSheet extends HandlebarsApplicationMixin(ItemSheetV2) {
    /** @override */
    static DEFAULT_OPTIONS = {
        classes: ["electricbastionland", "sheet", "item"],
        position: {
            width: 500,
            height: 480
        },
        window: {
            resizable: true
        },
        form: {
            submitOnChange: true,
            closeOnSubmit: false
        }
    };

    /** @override */
    static PARTS = {
        sheet: {
            template: "systems/electricbastionland/templates/item/item-sheet.hbs",
            scrollable: [""]
        }
    };

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);
        const TextEditorImpl = foundry.applications.ux.TextEditor.implementation ?? foundry.applications.ux.TextEditor;
        context.item = this.item;
        context.system = this.item.system;
        context.enrichedDescription = await TextEditorImpl.enrichHTML(context.system.description ?? "", {
            secrets: this.item.isOwner,
            relativeTo: this.item
        });
        return context;
    }
}
