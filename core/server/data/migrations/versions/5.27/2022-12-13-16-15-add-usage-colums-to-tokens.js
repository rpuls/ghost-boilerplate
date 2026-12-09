"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('tokens', 'updated_at', {
    type: 'dateTime',
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('tokens', 'first_used_at', {
    type: 'dateTime',
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('tokens', 'used_count', {
    type: 'integer',
    nullable: false,
    unsigned: true,
    defaultTo: 0,
}));
