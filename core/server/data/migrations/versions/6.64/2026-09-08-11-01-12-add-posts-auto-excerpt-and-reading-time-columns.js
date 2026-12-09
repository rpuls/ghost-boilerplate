"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
const addPostsColumn = (name, definition) => (0, utils_1.createAddColumnMigration)('posts', name, definition, { algorithm: 'auto' });
exports.default = (0, utils_1.combineNonTransactionalMigrations)(addPostsColumn('auto_excerpt', {
    type: 'string',
    maxlength: 500,
    nullable: true,
}), addPostsColumn('reading_time', {
    type: 'integer',
    unsigned: true,
    nullable: true,
}));
