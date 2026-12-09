"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const visibilitySettingCleanup = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const existingSetting = await knex('settings').where('key', '=', 'announcement_visibility');
    if (existingSetting.length) {
        logging_1.default.info(`Deleting setting: "announcement_visibility"`);
        await knex('settings').where('key', '=', 'announcement_visibility').del();
    }
    else {
        logging_1.default.info(`Setting: "announcement_visibility", was not found in the database. Skipping removal`);
    }
}, async function down() {
    // no-op: we don't want to recreate "announcement_visibility" setting
});
exports.default = (0, utils_1.combineTransactionalMigrations)(visibilitySettingCleanup, (0, utils_1.addSetting)({
    key: 'announcement_visibility',
    value: '[]',
    type: 'array',
    group: 'announcement',
}));
