"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
// newsletters.link_color was supposed to have a default value of 'accent' to match pre-emailCustomization behaviour
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Setting newsletters.link_color default to "accent"');
    await knex.schema.alterTable('newsletters', function (table) {
        table.string('link_color', 50).nullable().defaultTo('accent').alter();
    });
}, async function down(knex) {
    logging_1.default.info('Changing newsletters.link_color default to NULL');
    await knex.schema.alterTable('newsletters', function (table) {
        table.string('link_color', 50).nullable().defaultTo(null).alter();
    });
});
