"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const table_importer_1 = require("./table-importer");
const faker_1 = require("@faker-js/faker");
function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}
class RecommendationsImporter extends table_importer_1.TableImporter {
    static table = 'recommendations';
    static dependencies = [];
    defaultQuantity = 0;
    constructor(knex, transaction) {
        super(RecommendationsImporter.table, knex, transaction);
    }
    generate() {
        const id = this.fastFakeObjectId();
        return {
            id,
            url: faker_1.faker.internet.url(),
            title: capitalize(`${faker_1.faker.word.adjective()} ${faker_1.faker.word.noun()}`),
            excerpt: faker_1.faker.lorem.sentence(),
            featured_image: `https://api.dicebear.com/5.x/shapes/png?size=256&seed=${id}`,
            favicon: `https://api.dicebear.com/5.x/shapes/png?size=32&seed=${id}`,
            description: faker_1.faker.lorem.sentence(),
            one_click_subscribe: faker_1.faker.datatype.boolean(),
            created_at: faker_1.faker.date.past(),
            updated_at: faker_1.faker.date.past(),
        };
    }
}
module.exports = RecommendationsImporter;
