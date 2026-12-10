"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('users', 'threads', {
    type: 'string',
    maxlength: 191,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('users', 'bluesky', {
    type: 'string',
    maxlength: 191,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('users', 'mastodon', {
    type: 'string',
    maxlength: 191,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('users', 'tiktok', {
    type: 'string',
    maxlength: 191,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('users', 'youtube', {
    type: 'string',
    maxlength: 191,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('users', 'instagram', {
    type: 'string',
    maxlength: 191,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('users', 'linkedin', {
    type: 'string',
    maxlength: 191,
    nullable: true,
}));
