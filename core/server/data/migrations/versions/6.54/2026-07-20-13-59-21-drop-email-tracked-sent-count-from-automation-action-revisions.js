"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createDropColumnMigration)('automation_action_revisions', 'email_tracked_sent_count', {
    type: 'integer',
    nullable: true,
    unsigned: true,
}, { algorithm: 'auto' });
