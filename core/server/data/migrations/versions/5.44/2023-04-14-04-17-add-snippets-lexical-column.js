"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('snippets', 'lexical', {
    type: 'text',
    maxlength: 1000000000,
    fieldtype: 'long',
    nullable: true,
});
