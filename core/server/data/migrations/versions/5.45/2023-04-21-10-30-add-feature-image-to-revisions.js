"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('post_revisions', 'feature_image', {
    type: 'string',
    maxlength: 2000,
    nullable: true,
});
