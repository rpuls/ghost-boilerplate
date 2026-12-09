"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
// Apps are behind a private labs flag, so these tables only hold test data, which an app's
// identity can't be proven for. Clearing them lets the next migrations add the keys every
// installation now needs, which can't be added to filled tables without a placeholder value.
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    // Manifests first, as each references its installation.
    const manifests = await knex('app_installation_manifests').del();
    const installations = await knex('app_installations').del();
    logging_1.default.info(`Cleared ${installations} app installations and ${manifests} app installation manifests`);
}, async function down() {
    logging_1.default.warn('Not restoring cleared app installations, which were test data');
});
