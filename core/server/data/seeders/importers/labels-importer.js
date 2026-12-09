"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const table_importer_1 = require("./table-importer");
const faker_1 = require("@faker-js/faker");
const string_1 = require("@tryghost/string");
const blog_info_1 = require("../utils/blog-info");
const date_1 = require("../../../lib/db-types/date");
class LabelsImporter extends table_importer_1.TableImporter {
    static table = 'labels';
    static dependencies = [];
    defaultQuantity = 10;
    constructor(knex, transaction) {
        super(LabelsImporter.table, knex, transaction);
        this.generatedNames = new Set();
    }
    generateName() {
        let name;
        do {
            name = `${faker_1.faker.color.human()} ${faker_1.faker.person.jobType()}`;
            name = `${name[0].toUpperCase()}${name.slice(1)}`;
        } while (this.generatedNames.has(name));
        this.generatedNames.add(name);
        return name;
    }
    generate() {
        const name = this.generateName();
        return {
            id: this.fastFakeObjectId(),
            name,
            slug: `${(0, string_1.slugify)(name)}`,
            created_at: (0, date_1.toDatabaseDate)(blog_info_1.blogStartDate),
            updated_at: (0, date_1.toDatabaseDate)(blog_info_1.blogStartDate),
        };
    }
}
module.exports = LabelsImporter;
