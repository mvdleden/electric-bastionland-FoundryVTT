/**
 * Extend the basic ItemSheet with some very simple modifications
 * @extends {ItemSheet}
 */
export class ElectricBastionlandItemSheet extends (foundry.appv1?.sheets?.ItemSheet ?? ItemSheet) {

    /** @override */
    static get defaultOptions() {
        return foundry.utils.mergeObject(super.defaultOptions, {
            classes: ["electricbastionland", "sheet", "item"],
            width: 500,
            height: 440
        });
    }

    /** @override */
    get template() {
        const path = "systems/electricbastionland/templates/item";
        return `${path}/item-sheet.hbs`;
    }

    /* -------------------------------------------- */

    /** @override */
    async getData() {
        const context = await super.getData();
        context.system = this.item.system;
        const editor = foundry.applications?.ux?.TextEditor ?? TextEditor;
        context.enrichedDescription = await editor.enrichHTML(context.system.description ?? "", {
            secrets: this.item.isOwner,
            relativeTo: this.item
        });
        return context;
    }

    /* -------------------------------------------- */

    /** @override */
    setPosition(options = {}) {
        const position = super.setPosition(options);
        const sheetBody = this.element.find(".sheet-body");
        const bodyHeight = position.height - 192;
        sheetBody.css("height", bodyHeight);
        return position;
    }

    /* -------------------------------------------- */

    /** @override */
    activateListeners(html) {
        super.activateListeners(html);

        // Everything below here is only needed if the sheet is editable
        if (!this.options.editable) return;

        // Roll handlers, click handlers, etc. would go here.
    }
}
