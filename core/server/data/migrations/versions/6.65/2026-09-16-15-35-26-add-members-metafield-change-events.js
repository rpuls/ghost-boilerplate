"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addTable)('members_metafield_change_events', {
    id: { type: 'string', maxlength: 24, nullable: false, primary: true },
    member_id: {
        type: 'string',
        maxlength: 24,
        nullable: false,
        references: 'members.id',
        cascadeDelete: true,
    },
    written_by_type: { type: 'string', maxlength: 50, nullable: false },
    written_by_id: { type: 'string', maxlength: 24, nullable: true },
    source: { type: 'string', maxlength: 50, nullable: false },
    metafields: { type: 'text', maxlength: 16777215, fieldtype: 'medium', nullable: false },
    created_at: { type: 'dateTime', nullable: false },
});
