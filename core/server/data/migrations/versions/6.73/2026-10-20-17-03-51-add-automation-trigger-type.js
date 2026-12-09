"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('automations', 'trigger_type', {
    type: 'string',
    maxlength: 50,
    nullable: true,
    validations: { isIn: [['membership_started']] },
});
