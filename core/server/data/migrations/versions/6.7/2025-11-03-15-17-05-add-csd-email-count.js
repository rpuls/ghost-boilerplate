"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('emails', 'csd_email_count', {
    type: 'integer',
    nullable: true,
    unsigned: true,
});
