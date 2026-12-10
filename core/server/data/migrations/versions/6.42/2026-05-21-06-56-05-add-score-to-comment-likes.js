"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('comment_likes', 'score', {
    type: 'integer',
    nullable: false,
    defaultTo: 1,
});
