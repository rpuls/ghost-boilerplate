"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('offers', 'redemption_type', {
    type: 'string',
    maxlength: 50,
    nullable: false,
    defaultTo: 'signup',
});
