"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addPermissionToRole)({
    permission: 'Browse newsletters',
    role: 'Editor',
}), (0, utils_1.addPermissionToRole)({
    permission: 'Read newsletters',
    role: 'Editor',
}), (0, utils_1.addPermissionToRole)({
    permission: 'Browse newsletters',
    role: 'Author',
}), (0, utils_1.addPermissionToRole)({
    permission: 'Read newsletters',
    role: 'Author',
}));
