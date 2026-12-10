"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
// newsletters.link_color was supposed to have a default value of 'accent' to match pre-emailCustomization behaviour
// this migration changes previous default of NULL to 'accent' for all existing newsletters so we don't introduce unexpected changes
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Changing newsletters.link_color from NULL to "accent"');
    await knex('newsletters').whereNull('link_color').update({ link_color: 'accent' });
}, async function down() {
    // we don't know if a link color was intentionally set to 'accent'
    // and the setting hasn't been used before so we don't change any data
});
