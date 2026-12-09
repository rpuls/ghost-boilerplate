"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// First make a nullable column
exports.default = (0, utils_1.createAddColumnMigration)('members', 'transient_id', {
    type: 'string',
    maxlength: 191,
    nullable: true,
    unique: true,
});
