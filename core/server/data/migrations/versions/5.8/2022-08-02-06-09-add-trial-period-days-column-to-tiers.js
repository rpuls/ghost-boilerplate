"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('products', 'trial_days', {
    type: 'integer',
    unsigned: true,
    nullable: false,
    defaultTo: 0,
});
