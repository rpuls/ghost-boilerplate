"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addTable)('recommendation_subscribe_events', {
    id: { type: 'string', maxlength: 24, nullable: false, primary: true },
    recommendation_id: {
        type: 'string',
        maxlength: 24,
        nullable: false,
        references: 'recommendations.id',
        unique: false,
        cascadeDelete: true,
    },
    member_id: {
        type: 'string',
        maxlength: 24,
        nullable: true,
        references: 'members.id',
        unique: false,
        setNullDelete: true,
    },
    created_at: { type: 'dateTime', nullable: false },
});
