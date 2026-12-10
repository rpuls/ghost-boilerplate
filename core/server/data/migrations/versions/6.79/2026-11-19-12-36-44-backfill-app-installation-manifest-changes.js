"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
// Rows added before the `changes` column hold no record of what they changed, so they're stored
// as changing nothing, which is what the history showed of them. Apps are behind a private labs
// flag, so these rows are test data.
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    // MySQL fills a new text column on existing rows with an empty string. Typed as the stored
    // text, as the service's table type only allows inserts.
    const updated = await knex('app_installation_manifests')
        .where({ changes: '' })
        .update({ changes: '[]' });
    if (updated === 0) {
        logging_1.default.info('No app installation manifests needed their changes backfilled');
        return;
    }
    logging_1.default.info(`Stored no changes for ${updated} app installation manifests added before`);
}, async function down() {
    logging_1.default.info('Nothing to undo, as rolling back the changes column drops it');
});
