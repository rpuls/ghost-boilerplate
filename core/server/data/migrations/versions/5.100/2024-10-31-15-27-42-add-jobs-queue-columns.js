"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('jobs', 'metadata', {
    type: 'string',
    maxlength: 2000,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('jobs', 'queue_entry', {
    type: 'integer',
    nullable: true,
    unsigned: true,
}));
