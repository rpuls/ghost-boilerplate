"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('members', 'enable_updates_and_announcements', {
    type: 'boolean',
    nullable: true,
});
