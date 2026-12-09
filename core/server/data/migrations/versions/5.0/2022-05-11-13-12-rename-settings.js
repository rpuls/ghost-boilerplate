"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const lodash_1 = __importDefault(require("lodash"));
const utils_1 = require("../../utils");
const renameMappings = [
    {
        from: 'lang',
        to: 'locale',
    },
    {
        from: 'session_secret',
        to: 'admin_session_secret',
    },
];
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const keys = lodash_1.default.flatMap(renameMappings, (m) => {
        return [m.from, m.to];
    });
    const settings = await knex('settings').select('key', 'value').whereIn('key', keys);
    // eslint-disable-next-line no-restricted-syntax
    for (const renameMapping of renameMappings) {
        if (lodash_1.default.find(settings, { key: renameMapping.to }) &&
            lodash_1.default.find(settings, { key: renameMapping.from })) {
            const updatedValue = lodash_1.default.find(settings, { key: renameMapping.from }).value;
            // CASE: default settings were added already, update them with old values & remove old settings
            logging_1.default.info(`Updating ${renameMapping.to} with value from ${renameMapping.from}`);
            await knex('settings').where('key', renameMapping.to).update('value', updatedValue);
            logging_1.default.info(`Deleting ${renameMapping.from}`);
            await knex('settings').where('key', renameMapping.from).del();
        }
        else if (lodash_1.default.find(settings, { key: renameMapping.from })) {
            // CASE: old settings exist, update them
            logging_1.default.info(`Renaming ${renameMapping.from} to ${renameMapping.to}`);
            await knex('settings').where('key', renameMapping.from).update('key', renameMapping.to);
        }
        else {
            // CASE: old settings don't exist, let default settings create them
            logging_1.default.warn(`Setting ${renameMapping.from} is missing, skipping update`);
        }
    }
}, async function down() {
    // no-op: we can't rollback as there are irreversible migrations in 5.0
});
