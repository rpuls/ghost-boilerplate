"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
// Apps are behind a private labs flag, so these tables only hold test data. Stored manifests
// have no `scopes` field, which every manifest now needs and which says what an installation
// was approved for, so none of them can be read back or run. The staff history of those
// installations goes with them, as nothing can show it any more.
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const actions = await knex('actions').where({ resource_type: 'app_installation' }).del();
    // Manifests first, as each references its installation.
    const manifests = await knex('app_installation_manifests').del();
    const installations = await knex('app_installations').del();
    logging_1.default.info(`Cleared ${installations} app installations, ${manifests} app installation manifests and ${actions} of their staff history entries`);
}, async function down() {
    logging_1.default.warn('Not restoring cleared app installations, which were test data');
});
