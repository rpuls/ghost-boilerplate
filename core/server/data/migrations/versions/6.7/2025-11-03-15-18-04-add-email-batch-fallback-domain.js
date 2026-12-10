"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('email_batches', 'fallback_sending_domain', {
    type: 'boolean',
    nullable: false,
    defaultTo: false,
});
