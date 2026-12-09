"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const table_importer_1 = require("./table-importer");
const faker_1 = require("@faker-js/faker");
const string_1 = require("@tryghost/string");
const blog_info_1 = require("../utils/blog-info");
class BenefitsImporter extends table_importer_1.TableImporter {
    static table = 'benefits';
    static dependencies = [];
    defaultQuantity = 5;
    constructor(knex, transaction) {
        super(BenefitsImporter.table, knex, transaction);
    }
    generate() {
        const name = faker_1.faker.company.catchPhrase();
        const sixMonthsLater = new Date(blog_info_1.blogStartDate);
        sixMonthsLater.setMonth(sixMonthsLater.getMonth() + 6);
        return {
            id: this.fastFakeObjectId(),
            name,
            slug: `${(0, string_1.slugify)(name)}-${faker_1.faker.string.numeric(3)}`,
            created_at: faker_1.faker.date.between({ from: blog_info_1.blogStartDate, to: sixMonthsLater }),
        };
    }
}
module.exports = BenefitsImporter;
