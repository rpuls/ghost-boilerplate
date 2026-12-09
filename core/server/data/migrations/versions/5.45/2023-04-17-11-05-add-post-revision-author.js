"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('post_revisions', 'author_id', {
    type: 'string',
    maxlength: 24,
    nullable: true,
    references: 'users.id',
    cascadeDelete: false,
    constraintName: 'post_revs_author_id_foreign',
}), (0, utils_1.createAddColumnMigration)('post_revisions', 'title', {
    type: 'string',
    maxlength: 2000,
    nullable: true,
    validations: {
        isLength: {
            max: 255,
        },
    },
}));
