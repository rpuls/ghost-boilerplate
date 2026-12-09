"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('automated_email_recipients', 'automation_action_revision_id', {
    type: 'string',
    maxlength: 24,
    nullable: true,
    references: 'automation_action_revisions.id',
});
