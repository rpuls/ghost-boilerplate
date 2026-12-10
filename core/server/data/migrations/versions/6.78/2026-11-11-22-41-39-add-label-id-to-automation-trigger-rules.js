"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('automation_trigger_rules', 'label_id', {
    type: 'string',
    maxlength: 24,
    nullable: true,
    references: 'labels.id',
    restrictDelete: true,
}, { algorithm: 'auto' });
