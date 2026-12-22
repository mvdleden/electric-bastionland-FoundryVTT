/**
 * Data model for Electric Bastionland items.
 */
export class ItemData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;
        return {
            description: new fields.HTMLField({initial: ""}),
            quantity: new fields.NumberField({required: true, nullable: false, integer: true, min: 0, initial: 1}),
            armour: new fields.NumberField({required: true, nullable: false, integer: true, min: 0, initial: 0}),
            damageFormula: new fields.StringField({initial: ""}),
            equipped: new fields.BooleanField({initial: false}),
            bulky: new fields.BooleanField({initial: false}),
            blast: new fields.BooleanField({initial: false}),
            numberOfUses: new fields.NumberField({required: true, nullable: false, integer: true, min: 0, initial: 0})
        };
    }
}
