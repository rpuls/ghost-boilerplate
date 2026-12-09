"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const table_importer_1 = require("./table-importer");
const blog_info_1 = require("../utils/blog-info");
const faker_1 = require("@faker-js/faker");
const string_1 = require("@tryghost/string");
class NewslettersImporter extends table_importer_1.TableImporter {
    static table = 'newsletters';
    static dependencies = [];
    defaultQuantity = 2;
    sortOrder = 0;
    constructor(knex, transaction) {
        super(NewslettersImporter.table, knex, transaction);
    }
    generate() {
        const name = `${faker_1.faker.commerce.productAdjective()} ${faker_1.faker.word.noun()}`;
        const sortOrder = this.sortOrder;
        this.sortOrder = this.sortOrder + 1;
        const weekAfter = new Date(blog_info_1.blogStartDate);
        weekAfter.setDate(weekAfter.getDate() + 7);
        return {
            id: this.fastFakeObjectId(),
            uuid: faker_1.faker.string.uuid(),
            name,
            slug: `${(0, string_1.slugify)(name)}-${faker_1.faker.string.numeric(3)}`,
            sender_reply_to: 'newsletter',
            status: 'active',
            subscribe_on_signup: faker_1.faker.datatype.boolean(),
            sort_order: sortOrder,
            created_at: faker_1.faker.date.between({ from: blog_info_1.blogStartDate, to: weekAfter }),
        };
    }
}
module.exports = NewslettersImporter;
