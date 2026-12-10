"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('post_revisions', 'feature_image_caption', {
    type: 'text',
    maxlength: 65535,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('post_revisions', 'feature_image_alt', {
    type: 'string',
    maxlength: 191,
    nullable: true,
}));
