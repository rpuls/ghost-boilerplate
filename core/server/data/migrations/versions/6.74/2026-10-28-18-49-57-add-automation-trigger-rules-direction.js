"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('automation_trigger_rules', 'direction', {
    type: 'string',
    maxlength: 50,
    nullable: true,
    validations: { isIn: [['from', 'to']] },
});
