"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addPermissionToRole)({
    permission: 'Edit posts',
    role: 'Author',
}), (0, utils_1.addPermissionToRole)({
    permission: 'Edit posts',
    role: 'Contributor',
}), (0, utils_1.addPermissionToRole)({
    permission: 'Delete posts',
    role: 'Author',
}), (0, utils_1.addPermissionToRole)({
    permission: 'Delete posts',
    role: 'Contributor',
}));
