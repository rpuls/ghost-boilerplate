"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('members', 'last_commented_at', {
    type: 'dateTime',
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('members', 'bio', {
    type: 'string',
    nullable: true,
    maxlength: 191,
    validations: { isLength: { max: 50 } },
}), (0, utils_1.createAddColumnMigration)('members', 'enable_comment_notifications', {
    type: 'boolean',
    nullable: false,
    defaultTo: true,
}));
