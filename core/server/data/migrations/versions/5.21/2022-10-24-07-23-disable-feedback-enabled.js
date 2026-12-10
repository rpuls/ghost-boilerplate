"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(connection) {
    const affectedRows = await connection('newsletters')
        .update({
        feedback_enabled: false,
    })
        .where('feedback_enabled', true);
    if (affectedRows > 0) {
        // Only log if this site was affected by the issue.
        logging_1.default.info(`Disabled feedback for ${affectedRows} newsletter(s)`);
    }
}, async function down() {
    // no-op: we don't need to change it back
});
