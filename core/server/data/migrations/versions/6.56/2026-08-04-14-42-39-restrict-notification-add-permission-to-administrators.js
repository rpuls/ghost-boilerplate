"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.removePermissionFromRole)({
    permission: 'Add notifications',
    role: 'Editor',
}), (0, utils_1.removePermissionFromRole)({
    permission: 'Add notifications',
    role: 'Super Editor',
}));
