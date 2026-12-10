"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('comments', 'in_reply_to_id', {
    type: 'string',
    maxlength: 24,
    nullable: true,
    unique: false,
    references: 'comments.id',
    setNullDelete: true,
});
