"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('emails', 'source', {
    type: 'text',
    maxlength: 1000000000,
    fieldtype: 'long',
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('emails', 'source_type', {
    type: 'string',
    maxlength: 50,
    nullable: false,
    defaultTo: 'html',
}));
