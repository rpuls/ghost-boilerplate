"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addTable)('milestones', {
    id: { type: 'string', maxlength: 24, nullable: false, primary: true },
    type: { type: 'string', maxlength: 24, nullable: false },
    value: { type: 'integer', nullable: false },
    currency: { type: 'string', maxlength: 24, nullable: true },
    created_at: { type: 'dateTime', nullable: false },
    email_sent_at: { type: 'dateTime', nullable: true },
});
