"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('email_batches', 'error_status_code', {
    type: 'integer',
    nullable: true,
    unsigned: true,
}), (0, utils_1.createAddColumnMigration)('email_batches', 'error_message', {
    type: 'string',
    maxlength: 2000,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('email_batches', 'error_data', {
    type: 'text',
    maxlength: 1000000000,
    fieldtype: 'long',
    nullable: true,
}));
