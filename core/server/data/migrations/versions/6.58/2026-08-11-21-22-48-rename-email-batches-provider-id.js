"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createRenameColumnMigration)('email_batches', 'provider_id', 'mailgun_message_id', {
    algorithm: 'auto',
});
