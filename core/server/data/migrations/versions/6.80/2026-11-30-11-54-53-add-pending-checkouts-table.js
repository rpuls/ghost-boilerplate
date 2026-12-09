"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addTable)('pending_checkouts', {
    id: { type: 'string', maxlength: 24, nullable: false, primary: true },
    payload: { type: 'text', maxlength: 65535, nullable: false },
    created_at: { type: 'dateTime', nullable: false },
    expires_at: { type: 'dateTime', nullable: false, index: true },
});
