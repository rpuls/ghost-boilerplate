"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('newsletters', 'header_background_color', {
    type: 'string',
    maxlength: 50,
    nullable: false,
    defaultTo: 'transparent',
}), (0, utils_1.createAddColumnMigration)('newsletters', 'section_title_color', {
    type: 'string',
    maxlength: 50,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('newsletters', 'divider_color', {
    type: 'string',
    maxlength: 50,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('newsletters', 'button_color', {
    type: 'string',
    maxlength: 50,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('newsletters', 'link_color', {
    type: 'string',
    maxlength: 50,
    nullable: true,
}));
