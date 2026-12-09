"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
const migration = (0, utils_1.addTable)('suppressions', {
    id: { type: 'string', maxlength: 24, nullable: false, primary: true },
    email_address: { type: 'string', maxlength: 191, nullable: false, unique: true },
    email_id: { type: 'string', maxlength: 24, nullable: true, references: 'emails.id' },
    reason: { type: 'string', maxlength: 50, nullable: false },
    created_at: { type: 'dateTime', nullable: false },
});
exports.default = {
    up: migration.down,
    down: migration.up,
};
