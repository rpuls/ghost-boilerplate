"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addPermissionToRole)({
    permission: 'Browse newsletters',
    role: 'Admin Integration',
}), (0, utils_1.addPermissionToRole)({
    permission: 'Read newsletters',
    role: 'Admin Integration',
}), (0, utils_1.addPermissionToRole)({
    permission: 'Edit newsletters',
    role: 'Admin Integration',
}), (0, utils_1.addPermissionToRole)({
    permission: 'Add newsletters',
    role: 'Admin Integration',
}));
