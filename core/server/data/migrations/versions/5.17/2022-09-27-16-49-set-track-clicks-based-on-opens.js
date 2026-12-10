"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
// Set email_track_clicks to the current value of email_track_opens
exports.default = (0, utils_1.createTransactionalMigration)(async function up(connection) {
    const reuseValueOfSetting = await connection('settings')
        .where('key', '=', 'email_track_opens')
        .first();
    if (!reuseValueOfSetting) {
        logging_1.default.warn(`Skipped setting email_track_clicks to current value of email_track_opens - email_track_opens not found`);
        return;
    }
    const affectedRows = await connection('settings')
        .update({
        value: reuseValueOfSetting.value,
    })
        .where('key', '=', 'email_track_clicks');
    if (affectedRows === 1) {
        logging_1.default.info(`Set email_track_clicks to ${reuseValueOfSetting.value} (current email_track_opens value)`);
    }
    else {
        logging_1.default.warn(`Tried setting email_track_clicks to ${reuseValueOfSetting.value} — ${affectedRows} changes`);
    }
}, async function down() {
    // no-op: we don't need to change it back
});
