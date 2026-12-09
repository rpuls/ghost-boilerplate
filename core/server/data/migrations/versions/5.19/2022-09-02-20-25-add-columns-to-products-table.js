"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('products', 'monthly_price', {
    type: 'integer',
    unsigned: true,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('products', 'yearly_price', {
    type: 'integer',
    unsigned: true,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('products', 'currency', {
    type: 'string',
    maxlength: 50,
    nullable: true,
}));
