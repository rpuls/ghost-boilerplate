"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addTable)('tier_requirements', {
    requirement: { type: 'string', maxlength: 50, nullable: false, primary: true },
    tier_scope: {
        type: 'string',
        maxlength: 50,
        nullable: false,
        validations: { isIn: [['all_paid', 'selected_paid']] },
    },
    countries: { type: 'text', maxlength: 65535, nullable: true },
    created_at: { type: 'dateTime', nullable: false },
    updated_at: { type: 'dateTime', nullable: true },
});
