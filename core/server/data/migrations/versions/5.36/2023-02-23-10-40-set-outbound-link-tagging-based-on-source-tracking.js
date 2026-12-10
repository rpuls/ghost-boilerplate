"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
// Set outbound_link_tagging to the current value of members_track_sources
exports.default = (0, utils_1.createTransactionalMigration)(async function up(connection) {
    const reuseValueOfSetting = await connection('settings')
        .where('key', '=', 'members_track_sources')
        .first();
    if (!reuseValueOfSetting) {
        logging_1.default.warn(`Skipped setting outbound_link_tagging to current value of members_track_sources - members_track_sources not found`);
        return;
    }
    const affectedRows = await connection('settings')
        .update({
        value: reuseValueOfSetting.value,
    })
        .where('key', '=', 'outbound_link_tagging');
    if (affectedRows === 1) {
        logging_1.default.info(`Set outbound_link_tagging to ${reuseValueOfSetting.value} (current members_track_sources value)`);
    }
    else {
        logging_1.default.warn(`Tried setting outbound_link_tagging to ${reuseValueOfSetting.value} — ${affectedRows} changes`);
    }
}, async function down() {
    // no-op: we don't need to change it back
});
