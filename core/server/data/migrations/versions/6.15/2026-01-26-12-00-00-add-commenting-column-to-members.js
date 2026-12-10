"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('members', 'commenting', {
    type: 'text',
    maxlength: 65535,
    nullable: true,
});
