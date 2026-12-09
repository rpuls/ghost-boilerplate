"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createDropColumnMigration)('gift_links', 'revoked_at', {
    type: 'dateTime',
    nullable: true,
});
