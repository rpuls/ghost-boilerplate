"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('members_status_events', 'batch_id', {
    type: 'string',
    maxlength: 24,
    nullable: true,
}, { algorithm: 'auto' });
