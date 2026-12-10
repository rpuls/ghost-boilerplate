"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('automated_emails', 'email_design_setting_id', {
    type: 'string',
    maxlength: 24,
    nullable: true,
    references: 'email_design_settings.id',
});
