"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// Rows for rotating the signing keypairs; empty until a rotation is in progress
const keys = [
    'ghost_next_private_key',
    'ghost_previous_public_key',
    'members_next_private_key',
    'members_previous_public_key',
];
exports.default = (0, utils_1.combineTransactionalMigrations)(...keys.map((key) => (0, utils_1.addSetting)({
    key,
    value: null,
    type: 'string',
    group: 'core',
})));
