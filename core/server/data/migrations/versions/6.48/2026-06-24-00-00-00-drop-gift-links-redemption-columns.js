"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createDropColumnMigration)('gift_links', 'redeemed_count', {
    type: 'integer',
    nullable: false,
    unsigned: true,
    defaultTo: 0,
}), (0, utils_1.createDropColumnMigration)('gift_links', 'last_redeemed_at', {
    type: 'dateTime',
    nullable: true,
}));
