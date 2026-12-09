"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const table_importer_1 = require("./table-importer");
const faker_1 = require("@faker-js/faker");
const date_1 = require("../../../lib/db-types/date");
class WebMentionsImporter extends table_importer_1.TableImporter {
    static table = 'mentions';
    static dependencies = [];
    defaultQuantity = 23;
    constructor(knex, transaction, { baseUrl }) {
        super(WebMentionsImporter.table, knex, transaction);
        this.baseUrl = baseUrl;
    }
    generate() {
        const id = this.fastFakeObjectId();
        const author = `${faker_1.faker.person.fullName()}`;
        // Generating only incoming recommendations for now, since we don't use webmentions for other things atm
        return {
            id,
            source: `${faker_1.faker.internet.url()}/.well-known/recommendations.json`,
            source_title: faker_1.faker.lorem.sentence(5),
            source_site_title: `${author}'s ${faker_1.faker.word.noun()}`,
            source_excerpt: faker_1.faker.lorem.paragraph(),
            source_author: author,
            source_featured_image: `https://api.dicebear.com/5.x/shapes/png?size=256&seed=${id}`,
            source_favicon: `https://api.dicebear.com/5.x/bottts/png?size=32&seed=${id}`,
            target: `${this.baseUrl}`,
            resource_id: null,
            resource_type: null,
            created_at: (0, date_1.toDatabaseDate)(faker_1.faker.date.past()),
            payload: JSON.stringify({}),
            deleted: 0,
            verified: 1,
        };
    }
}
module.exports = WebMentionsImporter;
