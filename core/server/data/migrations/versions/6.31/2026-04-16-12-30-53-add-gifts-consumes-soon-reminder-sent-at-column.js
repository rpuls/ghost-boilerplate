"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('gifts', 'consumes_soon_reminder_sent_at', {
    type: 'dateTime',
    nullable: true,
});
