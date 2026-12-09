"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('newsletters', 'title_font_weight', {
    type: 'string',
    maxlength: 50,
    nullable: false,
    defaultTo: 'bold',
}), (0, utils_1.createAddColumnMigration)('newsletters', 'link_style', {
    type: 'string',
    maxlength: 50,
    nullable: false,
    defaultTo: 'underline',
}), (0, utils_1.createAddColumnMigration)('newsletters', 'image_corners', {
    type: 'string',
    maxlength: 50,
    nullable: false,
    defaultTo: 'square',
}));
