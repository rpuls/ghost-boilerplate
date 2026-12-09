"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('newsletters', 'background_color', {
    type: 'string',
    maxlength: 50,
    nullable: false,
    defaultTo: 'light',
}), (0, utils_1.createAddColumnMigration)('newsletters', 'border_color', {
    type: 'string',
    maxlength: 50,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('newsletters', 'title_color', {
    type: 'string',
    maxlength: 50,
    nullable: true,
}));
