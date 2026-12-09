"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addTable)('tinybird_syncs', {
    id: { type: 'string', maxlength: 24, nullable: false, primary: true },
    table_name: { type: 'string', maxlength: 191, nullable: false, unique: true },
    last_synced_updated_at: { type: 'dateTime', nullable: false },
    last_synced_id: { type: 'string', maxlength: 24, nullable: false },
    created_at: { type: 'dateTime', nullable: false },
    updated_at: { type: 'dateTime', nullable: true },
});
