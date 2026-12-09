"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const faker_1 = require("@faker-js/faker");
const string_1 = require("@tryghost/string");
const table_importer_1 = require("./table-importer");
const date_1 = require("../../../lib/db-types/date");
class TagsImporter extends table_importer_1.TableImporter {
    static table = 'tags';
    static dependencies = ['users'];
    defaultQuantity = faker_1.faker.number.int({
        min: 16,
        max: 24,
    });
    constructor(knex, transaction) {
        super(TagsImporter.table, knex, transaction);
    }
    async import(quantity = this.defaultQuantity) {
        this.users = await this.transaction.select('id').from('users');
        await super.import(quantity);
    }
    generate() {
        let name = `${faker_1.faker.color.human()} ${faker_1.faker.person.jobType()} ${faker_1.faker.string.numeric(10)}`;
        name = `${name[0].toUpperCase()}${name.slice(1)}`;
        const threeYearsAgo = new Date();
        threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);
        const twoYearsAgo = new Date();
        twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
        return {
            id: this.fastFakeObjectId(),
            name,
            slug: (0, string_1.slugify)(name),
            description: faker_1.faker.lorem.sentence(),
            created_at: (0, date_1.toDatabaseDate)(faker_1.faker.date.between({ from: threeYearsAgo, to: twoYearsAgo })),
        };
    }
}
module.exports = TagsImporter;
