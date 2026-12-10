"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addTable)('outbox', {
    id: { type: 'string', maxlength: 24, nullable: false, primary: true },
    event_type: { type: 'string', maxlength: 50, nullable: false },
    status: { type: 'string', maxlength: 50, nullable: false, defaultTo: 'pending' },
    payload: { type: 'text', maxlength: 65535, nullable: false },
    created_at: { type: 'dateTime', nullable: false },
    updated_at: { type: 'dateTime', nullable: true },
    retry_count: { type: 'integer', nullable: false, unsigned: true, defaultTo: 0 },
    last_retry_at: { type: 'dateTime', nullable: true },
    message: { type: 'string', maxlength: 2000, nullable: true },
    '@@INDEXES@@': [['event_type', 'status', 'created_at']],
});
