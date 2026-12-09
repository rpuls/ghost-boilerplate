"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('posts', 'show_title_and_feature_image', {
    type: 'boolean',
    nullable: false,
    defaultTo: true,
});
