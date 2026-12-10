"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('tokens', 'otc_used_count', {
    type: 'integer',
    nullable: false,
    unsigned: true,
    defaultTo: 0,
});
