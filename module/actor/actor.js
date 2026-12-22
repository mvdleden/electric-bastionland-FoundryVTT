/**
 * Extend the base Actor document with Electric Bastionland roll and damage helpers.
 */
export class ElectricBastionlandActor extends foundry.documents.Actor {
    /**
     * Roll an ability save (1d20 equal to or under the current ability value).
     * @param {string} abilityKey
     * @param {object} [options]
     * @param {boolean} [options.critical=false]
     * @returns {Promise<ChatMessage|null>}
     */
    async rollAbilitySave(abilityKey, {critical = false} = {}) {
        const ability = this.system.abilities?.[abilityKey];
        if (!ability) return null;

        const RollClass = foundry.dice.Roll;
        const MessageClass = foundry.documents.ChatMessage;
        const renderTemplate = foundry.applications.handlebars.renderTemplate;

        const formula = `1d20cs<=@abilities.${abilityKey}.value`;
        const roll = await new RollClass(formula, this.getRollData()).evaluate();
        const dieResult = roll.dice?.[0]?.results?.[0]?.result ?? roll.dice?.[0]?.total ?? roll.total;
        const target = Number(ability.value) || 0;
        const success = roll.total > 0;
        const abilityLabel = game.i18n.localize(`EBL.stats.${abilityKey.toLowerCase()}`);
        const flavor = critical
            ? game.i18n.format("EBL.criticalSaveFlavor", {ability: abilityLabel})
            : game.i18n.format("EBL.abilitySave", {ability: abilityLabel});

        const content = await renderTemplate(
            "systems/electricbastionland/templates/chat/ability-roll.hbs",
            {
                formula: roll.formula,
                tooltip: await roll.getTooltip(),
                total: roll.total,
                dieResult,
                target,
                success
            }
        );

        return roll.toMessage({
            speaker: MessageClass.getSpeaker({actor: this}),
            flavor,
            content
        });
    }

    /**
     * Roll a 1d6 Luck roll.
     * @returns {Promise<ChatMessage>}
     */
    async rollLuck() {
        const RollClass = foundry.dice.Roll;
        const MessageClass = foundry.documents.ChatMessage;
        const roll = await new RollClass("1d6", this.getRollData()).evaluate();
        return roll.toMessage({
            speaker: MessageClass.getSpeaker({actor: this}),
            flavor: game.i18n.localize("EBL.luckRoll")
        });
    }

    /**
     * Roll item damage, supporting Normal, Impaired (1d4), and Enhanced (1d12) modes.
     * @param {string} formula
     * @param {object} [options]
     * @param {string} [options.itemName=""]
     * @param {"normal"|"impaired"|"enhanced"} [options.mode="normal"]
     * @returns {Promise<ChatMessage|null>}
     */
    async rollDamage(formula, {itemName = "", mode = "normal"} = {}) {
        const effectiveFormula = mode === "impaired"
            ? "1d4"
            : mode === "enhanced"
                ? "1d12"
                : formula;
        if (!effectiveFormula) return null;

        const RollClass = foundry.dice.Roll;
        const MessageClass = foundry.documents.ChatMessage;
        const roll = await new RollClass(effectiveFormula, this.getRollData()).evaluate();

        let flavor = "";
        if (mode === "impaired") {
            flavor = game.i18n.format("EBL.damageImpairedWith", {item: itemName});
        } else if (mode === "enhanced") {
            flavor = game.i18n.format("EBL.damageEnhancedWith", {item: itemName});
        } else {
            flavor = game.i18n.format("EBL.damageWith", {item: itemName});
        }

        return roll.toMessage({
            speaker: MessageClass.getSpeaker({actor: this}),
            flavor
        });
    }

    /**
     * Apply incoming damage per Electric Bastionland rules:
     * subtract Armour, drain HP first, spill excess into STR, and flag Scar / Critical Damage / Death.
     * @param {number} amount
     * @param {object} [options]
     * @param {boolean} [options.ignoreArmour=false]
     * @returns {Promise<object>}
     */
    async applyDamage(amount, {ignoreArmour = false} = {}) {
        const incoming = Math.max(0, Math.floor(Number(amount) || 0));
        const armour = ignoreArmour ? 0 : Math.max(0, Number(this.system.armour) || 0);
        const afterArmour = Math.max(0, incoming - armour);

        const currentHp = Math.max(0, Number(this.system.hp?.value) || 0);
        const currentStr = Math.max(0, Number(this.system.abilities?.STR?.value) || 0);

        const hpDamage = Math.min(currentHp, afterArmour);
        const newHp = currentHp - hpDamage;
        const strDamage = afterArmour - hpDamage;
        const newStr = Math.max(0, currentStr - strDamage);

        const updates = {};
        if (hpDamage > 0) updates["system.hp.value"] = newHp;
        if (strDamage > 0) updates["system.abilities.STR.value"] = newStr;
        if (Object.keys(updates).length) {
            await this.update(updates);
        }

        const totalApplied = hpDamage + strDamage;
        const scar = currentHp > 0 && newHp === 0 && strDamage === 0;
        const dead = strDamage > 0 && newStr === 0;
        const criticalSaveRequired = strDamage > 0 && newStr > 0;

        const renderTemplate = foundry.applications.handlebars.renderTemplate;
        const MessageClass = foundry.documents.ChatMessage;

        const content = await renderTemplate(
            "systems/electricbastionland/templates/chat/damage-taken.hbs",
            {
                incoming,
                armour,
                ignoreArmour,
                hpDamage,
                newHp,
                strDamage,
                newStr,
                totalApplied,
                scar,
                dead,
                criticalSaveRequired,
                actorUuid: this.uuid
            }
        );

        await MessageClass.create({
            speaker: MessageClass.getSpeaker({actor: this}),
            flavor: game.i18n.localize("EBL.damageTaken"),
            content
        });

        return {
            incoming,
            armour,
            ignoreArmour,
            hpDamage,
            newHp,
            strDamage,
            newStr,
            scar,
            dead,
            criticalSaveRequired
        };
    }
}
