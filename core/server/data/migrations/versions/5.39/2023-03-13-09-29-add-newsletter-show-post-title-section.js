"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('newsletters', 'show_post_title_section', {
    type: 'boolean',
    nullable: false,
    defaultTo: true,
});
