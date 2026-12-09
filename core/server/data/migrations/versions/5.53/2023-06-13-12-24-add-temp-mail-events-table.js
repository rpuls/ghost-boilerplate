"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addTable)('temp_mail_events', {
    id: { type: 'string', maxlength: 100, nullable: false, primary: true },
    type: { type: 'string', maxlength: 50, nullable: false },
    message_id: { type: 'string', maxlength: 150, nullable: false },
    recipient: { type: 'string', maxlength: 191, nullable: false },
    occurred_at: { type: 'dateTime', nullable: false },
});
