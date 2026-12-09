"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const table_importer_1 = require("./table-importer");
const faker_1 = require("@faker-js/faker");
const string_1 = require("@tryghost/string");
const security_1 = __importDefault(require("@tryghost/security"));
const date_1 = require("../../../lib/db-types/date");
class UsersImporter extends table_importer_1.TableImporter {
    static table = 'users';
    static dependencies = [];
    defaultQuantity = 8;
    constructor(knex, transaction) {
        super(UsersImporter.table, knex, transaction);
    }
    async generate() {
        const firstName = faker_1.faker.person.firstName();
        const lastName = faker_1.faker.person.lastName();
        const name = `${firstName} ${lastName}`;
        return {
            id: this.fastFakeObjectId(),
            name,
            slug: (0, string_1.slugify)(name),
            password: await security_1.default.password.hash(faker_1.faker.color.human()),
            email: faker_1.faker.internet.email({ firstName, lastName }),
            profile_image: faker_1.faker.image.avatar(),
            created_at: (0, date_1.toDatabaseDate)(faker_1.faker.date.between({ from: new Date(2016, 0), to: new Date() })),
        };
    }
}
module.exports = UsersImporter;
