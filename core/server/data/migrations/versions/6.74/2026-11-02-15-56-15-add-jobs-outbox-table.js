"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// Takes the table out of development, so `replaceDevelopmentCopy` replaces the copy that
// development and testing databases already have.
exports.default = (0, utils_1.addTable)('jobs_outbox', {
    id: { type: 'string', maxlength: 24, nullable: false, primary: true },
    envelope: { type: 'text', maxlength: 65535, nullable: false },
    created_at: { type: 'dateTime', nullable: false },
    available_at: { type: 'dateTime', nullable: false },
    submitted_at: { type: 'dateTime', nullable: true },
    '@@INDEXES@@': [['submitted_at', 'available_at']],
}, { replaceDevelopmentCopy: true });
