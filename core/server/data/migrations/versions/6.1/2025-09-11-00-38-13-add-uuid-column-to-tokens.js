"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('tokens', 'uuid', {
    type: 'string',
    maxlength: 36,
    nullable: true,
    unique: true,
});
