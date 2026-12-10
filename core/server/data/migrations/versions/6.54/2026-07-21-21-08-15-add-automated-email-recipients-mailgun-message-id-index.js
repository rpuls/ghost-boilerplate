"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddIndexMigration)('automated_email_recipients', ['mailgun_message_id'], {
    length: 31,
});
