const {HandlebarsApplicationMixin, DialogV2} = foundry.applications.api;
const {ActorSheetV2} = foundry.applications.sheets;

/**
 * ApplicationV2 Character Sheet for Electric Bastionland.
 */
export class ElectricBastionlandActorSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
    /** @override */
    static DEFAULT_OPTIONS = {
        classes: ["electricbastionland", "sheet", "actor"],
        position: {
            width: 600,
            height: 680
        },
        window: {
            resizable: true
        },
        form: {
            submitOnChange: true,
            closeOnSubmit: false
        },
        actions: {
            rollAbility: ElectricBastionlandActorSheet.#onRollAbility,
            rollLuck: ElectricBastionlandActorSheet.#onRollLuck,
            rollItemDamage: ElectricBastionlandActorSheet.#onRollItemDamage,
            rest: ElectricBastionlandActorSheet.#onRest,
            restoreAbilities: ElectricBastionlandActorSheet.#onRestoreAbilities,
            takeDamage: ElectricBastionlandActorSheet.#onTakeDamage,
            createItem: ElectricBastionlandActorSheet.#onCreateItem,
            editItem: ElectricBastionlandActorSheet.#onEditItem,
            deleteItem: ElectricBastionlandActorSheet.#onDeleteItem,
            toggleEquip: ElectricBastionlandActorSheet.#onToggleEquip,
            useItem: ElectricBastionlandActorSheet.#onUseItem
        }
    };

    /** @override */
    static PARTS = {
        sheet: {
            template: "systems/electricbastionland/templates/actor/actor-sheet.hbs",
            scrollable: [""]
        }
    };

    /** @override */
    static TABS = {
        primary: {
            tabs: [
                {id: "description", label: "EBL.description"},
                {id: "items", label: "EBL.items"}
            ],
            initial: "description"
        }
    };

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);
        const TextEditorImpl = foundry.applications.ux.TextEditor.implementation ?? foundry.applications.ux.TextEditor;
        context.actor = this.actor;
        context.system = this.actor.system;
        context.items = this.actor.items.contents;
        context.tabs = this._prepareTabs("primary");
        context.enrichedBiography = await TextEditorImpl.enrichHTML(context.system.biography ?? "", {
            secrets: this.actor.isOwner,
            relativeTo: this.actor
        });
        return context;
    }

    /**
     * @this {ElectricBastionlandActorSheet}
     * @param {PointerEvent} event
     * @param {HTMLElement} target
     */
    static async #onRollAbility(event, target) {
        event.preventDefault();
        const abilityKey = target.dataset.ability;
        if (!abilityKey) return;
        return this.actor.rollAbilitySave(abilityKey);
    }

    /**
     * @this {ElectricBastionlandActorSheet}
     * @param {PointerEvent} event
     */
    static async #onRollLuck(event) {
        event.preventDefault();
        return this.actor.rollLuck();
    }

    /**
     * Roll item damage. Shift-click opens a dialog for Impaired (1d4) / Normal / Enhanced (1d12).
     * @this {ElectricBastionlandActorSheet}
     * @param {PointerEvent} event
     * @param {HTMLElement} target
     */
    static async #onRollItemDamage(event, target) {
        event.preventDefault();
        const item = this.#getItemFromTarget(target);
        if (!item?.system?.damageFormula) return;

        let mode = "normal";
        if (event.shiftKey) {
            mode = await DialogV2.wait({
                window: {title: game.i18n.format("EBL.damageDialogTitle", {item: item.name})},
                content: `<p>${game.i18n.localize("EBL.damageDialogPrompt")}</p>`,
                buttons: [
                    {
                        action: "impaired",
                        label: game.i18n.localize("EBL.damageImpaired")
                    },
                    {
                        action: "normal",
                        label: game.i18n.format("EBL.damageNormal", {formula: item.system.damageFormula}),
                        default: true
                    },
                    {
                        action: "enhanced",
                        label: game.i18n.localize("EBL.damageEnhanced")
                    }
                ],
                rejectClose: false
            });
            if (!mode) return;
        }

        return this.actor.rollDamage(item.system.damageFormula, {itemName: item.name, mode});
    }

    /**
     * Rest restores HP unless the character is Deprived.
     * @this {ElectricBastionlandActorSheet}
     * @param {PointerEvent} event
     */
    static async #onRest(event) {
        event.preventDefault();
        if (!this.isEditable || this.actor.system.deprived) return;
        return this.actor.update({"system.hp.value": this.actor.system.hp.max});
    }

    /**
     * Restore STR, DEX, and CHA to their maximum values.
     * @this {ElectricBastionlandActorSheet}
     * @param {PointerEvent} event
     */
    static async #onRestoreAbilities(event) {
        event.preventDefault();
        if (!this.isEditable) return;
        return this.actor.update({
            "system.abilities.STR.value": this.actor.system.abilities.STR.max,
            "system.abilities.DEX.value": this.actor.system.abilities.DEX.max,
            "system.abilities.CHA.value": this.actor.system.abilities.CHA.max
        });
    }

    /**
     * Prompt for incoming damage and apply Armour -> HP -> STR rules.
     * @this {ElectricBastionlandActorSheet}
     * @param {PointerEvent} event
     */
    static async #onTakeDamage(event) {
        event.preventDefault();
        if (!this.isEditable) return;

        const amountLabel = game.i18n.localize("EBL.damageAmount");
        const ignoreLabel = game.i18n.localize("EBL.ignoreArmour");
        const content = `
            <div class="ebl-dialog-fields">
                <label class="ebl-dialog-field">
                    <span>${amountLabel}</span>
                    <input type="number" name="amount" min="0" step="1" value="1" autofocus/>
                </label>
                <label class="ebl-dialog-checkbox">
                    <input type="checkbox" name="ignoreArmour"/>
                    <span>${ignoreLabel}</span>
                </label>
            </div>
        `;

        const result = await DialogV2.input({
            window: {title: game.i18n.localize("EBL.takeDamage")},
            content,
            ok: {
                label: game.i18n.localize("EBL.applyDamage"),
                icon: "fas fa-heart-crack"
            },
            rejectClose: false
        });
        if (!result) return;

        return this.actor.applyDamage(result.amount, {ignoreArmour: Boolean(result.ignoreArmour)});
    }

    /**
     * Create a new owned item.
     * @this {ElectricBastionlandActorSheet}
     * @param {PointerEvent} event
     * @param {HTMLElement} target
     */
    static async #onCreateItem(event, target) {
        event.preventDefault();
        if (!this.isEditable) return;
        const type = target.dataset.type || "item";
        const itemData = {
            name: game.i18n.localize("EBL.newItem"),
            type
        };
        return this.actor.createEmbeddedDocuments("Item", [itemData]);
    }

    /**
     * Open an owned item's sheet.
     * @this {ElectricBastionlandActorSheet}
     * @param {PointerEvent} event
     * @param {HTMLElement} target
     */
    static async #onEditItem(event, target) {
        event.preventDefault();
        const item = this.#getItemFromTarget(target);
        item?.sheet?.render({force: true});
    }

    /**
     * Confirm and delete an owned item.
     * @this {ElectricBastionlandActorSheet}
     * @param {PointerEvent} event
     * @param {HTMLElement} target
     */
    static async #onDeleteItem(event, target) {
        event.preventDefault();
        if (!this.isEditable) return;
        const item = this.#getItemFromTarget(target);
        if (!item) return;

        const confirmed = await DialogV2.confirm({
            window: {title: game.i18n.localize("EBL.deleteItem")},
            content: `<p>${game.i18n.format("EBL.deleteItemConfirm", {item: foundry.utils.escapeHTML(item.name)})}</p>`,
            rejectClose: false,
            modal: true
        });
        if (!confirmed) return;

        return this.actor.deleteEmbeddedDocuments("Item", [item.id]);
    }

    /**
     * Quickly toggle an item's equipped state directly from the character sheet.
     * @this {ElectricBastionlandActorSheet}
     * @param {PointerEvent} event
     * @param {HTMLElement} target
     */
    static async #onToggleEquip(event, target) {
        event.preventDefault();
        if (!this.isEditable) return;
        const item = this.#getItemFromTarget(target);
        if (!item) return;
        return item.update({"system.equipped": !item.system.equipped});
    }

    /**
     * Spend 1 use on click, or add 1 use on Shift-click.
     * @this {ElectricBastionlandActorSheet}
     * @param {PointerEvent} event
     * @param {HTMLElement} target
     */
    static async #onUseItem(event, target) {
        event.preventDefault();
        if (!this.isEditable) return;
        const item = this.#getItemFromTarget(target);
        if (!item) return;
        const current = Math.max(0, Number(item.system.numberOfUses) || 0);
        const next = event.shiftKey ? current + 1 : Math.max(0, current - 1);
        return item.update({"system.numberOfUses": next});
    }

    /**
     * Locate the owned Item corresponding to an action button inside an item row.
     * @param {HTMLElement} target
     * @returns {Item|undefined}
     */
    #getItemFromTarget(target) {
        const row = target.closest("[data-item-id]");
        const itemId = row?.dataset.itemId;
        return itemId ? this.actor.items.get(itemId) : undefined;
    }
}
