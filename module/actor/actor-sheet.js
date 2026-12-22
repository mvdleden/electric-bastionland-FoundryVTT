/**
 * Extend the basic ActorSheet with some very simple modifications
 * @extends {ActorSheet}
 */
export class ElectricBastionlandActorSheet extends (foundry.appv1?.sheets?.ActorSheet ?? ActorSheet) {
    /** @override */
    static get defaultOptions() {
        return foundry.utils.mergeObject(super.defaultOptions, {
            classes: [
                "electricbastionland",
                "sheet",
                "actor"
            ],
            template: "systems/electricbastionland/templates/actor/actor-sheet.hbs",
            width: 600,
            height: 600,
            tabs: [
                {
                    navSelector: ".sheet-tabs",
                    contentSelector: ".sheet-body",
                    initial: "description",
                },
            ],
        });
    }

    /* -------------------------------------------- */
    /** @override */
    async getData() {
        const context = await super.getData();
        context.system = this.actor.system;
        const editor = foundry.applications?.ux?.TextEditor ?? TextEditor;
        context.enrichedBiography = await editor.enrichHTML(context.system.biography ?? "", {
            secrets: this.actor.isOwner,
            relativeTo: this.actor
        });

        return context;
    }

    /** @override */
    activateListeners(html) {
        super.activateListeners(html);

        // Everything below here is only needed if the sheet is editable
        if (!this.options.editable) return;

        // Handle rollable items and attributes
        html.find(".rollable").on("click", this._onItemRoll.bind(this));

        // Update Inventory Item
        html.find('.item-edit').click(ev => {
            const li = $(ev.currentTarget).parents(".item")[0];
            const item = this.actor.items.get(li.dataset.itemId);
            item.sheet.render(true);
        });

        // Delete Inventory Item
        html.find('.item-delete').click(ev => {
            const li = $(ev.currentTarget).parents(".item")[0];
            this.actor.deleteEmbeddedDocuments("Item", [li.dataset.itemId]);
        });

        html.find(".item-create").click(this._onItemCreate.bind(this));

        // Add draggable for macros.
        html.find(".attributes a.attribute-roll").each((i, a) => {
            a.setAttribute("draggable", true);
            a.addEventListener("dragstart", ev => {
                let dragData = ev.currentTarget.dataset;
                ev.dataTransfer.setData('text/plain', JSON.stringify(dragData));
            }, false);
        });

        // Rest restores HP
        html.find('.rest')
            .click(async ev => {
                // Someone DEPRIVED of a crucial need (e.g.
                // food,water or warmth) cannot benefit from RESTS
                if (!this.actor.system.deprived) {
                    await this.actor.update({'system.hp.value': this.actor.system.hp.max});
                }
            });

        html.find('.restore')
            .click(async ev => {
                await this.actor.update({
                    'system.abilities.STR.value': this.actor.system.abilities.STR.max,
                    'system.abilities.DEX.value': this.actor.system.abilities.DEX.max,
                    'system.abilities.CHA.value': this.actor.system.abilities.CHA.max
                });
            });


    }

    /* -------------------------------------------- */

    /**
     * Handle creating a new Owned Item for the actor using initial data defined in the HTML dataset
     * @param {Event} event   The originating click event
     * @private
     */
    _onItemCreate(event) {
        event.preventDefault();
        const header = event.currentTarget;
        // Get the type of item to create.
        const type = header.dataset.type;
        // Grab any data associated with this control.
        const data = foundry.utils.duplicate(header.dataset);
        // Initialize a default name.
        const name = game.i18n.localize("EBL.newItem");
        // Prepare the item object.
        const itemData = {
            name: name,
            type: type,
            system: data,
        };
        // Remove the type from the dataset since it's in the itemData.type prop.
        delete itemData.system["type"];

        // Finally, create the item!
        return this.actor.createEmbeddedDocuments("Item", [itemData]);
    }

    /**
     * Handle clickable rolls.
     * @param {Event} event   The originating click event
     * @private
     */
    _onItemRoll(event) {
        event.preventDefault();
        const element = event.currentTarget;
        const dataset = element.dataset;

        if (dataset.roll) {
            const RollClass = foundry.dice?.Roll ?? Roll;
            const MessageClass = foundry.documents?.ChatMessage ?? ChatMessage;
            const roll = new RollClass(dataset.roll, this.actor.getRollData());
            let label = dataset.label || '';
            return roll.roll().then(async result => {
                const messageData = {
                    speaker: MessageClass.getSpeaker({actor: this.actor}),
                    flavor: label,
                };
                if (dataset.rollType === "ability") {
                    messageData.content = await result.render({
                        template: "systems/electricbastionland/templates/chat/ability-roll.hbs",
                    });
                }
                return result.toMessage(messageData);
            });
        }
    }

}
