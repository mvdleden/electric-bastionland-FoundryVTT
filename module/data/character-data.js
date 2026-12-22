/**
 * Data model for Electric Bastionland characters.
 */
export class CharacterData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;
        const abilityField = () => new fields.SchemaField({
            value: new fields.NumberField({required: true, nullable: false, integer: true, initial: 10}),
            max: new fields.NumberField({required: true, nullable: false, integer: true, initial: 10})
        });

        return {
            failedCareer: new fields.StringField({initial: ""}),
            biography: new fields.HTMLField({initial: ""}),
            deprived: new fields.BooleanField({initial: false}),
            pounds: new fields.NumberField({required: true, nullable: false, integer: true, initial: 0}),
            hp: new fields.SchemaField({
                value: new fields.NumberField({required: true, nullable: false, integer: true, initial: 10}),
                max: new fields.NumberField({required: true, nullable: false, integer: true, initial: 10})
            }),
            abilities: new fields.SchemaField({
                STR: abilityField(),
                DEX: abilityField(),
                CHA: abilityField()
            }),
            debt: new fields.NumberField({required: true, nullable: false, integer: true, initial: 10000}),
            debtOwedTo: new fields.StringField({initial: ""}),
            scars: new fields.StringField({initial: ""}),
            hpDescription: new fields.StringField({initial: ""}),
            poundsDescription: new fields.StringField({initial: ""})
        };
    }

    /** @override */
    prepareDerivedData() {
        const items = this.parent?.items ?? [];

        // Sum all armour for equipped items, capped at 3 per Electric Bastionland rules.
        let rawArmour = 0;
        let bulkyCount = 0;

        for (const item of items) {
            if (item.system?.equipped) {
                const armour = Number(item.system.armour) || 0;
                if (armour > 0) rawArmour += armour;
            }
            if (item.system?.bulky) {
                const quantity = Number(item.system.quantity);
                bulkyCount += quantity > 0 ? quantity : 1;
            }
        }

        this.armour = Math.min(3, rawArmour);
        this.bulkyCount = bulkyCount;
        this.tooBulky = bulkyCount > 2;

        if (this.tooBulky) {
            this.hp.value = 0;
        }
    }
}
