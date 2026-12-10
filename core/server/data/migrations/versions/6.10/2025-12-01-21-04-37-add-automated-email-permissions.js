"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addPermissionWithRoles)({
    name: 'Browse automated emails',
    action: 'browse',
    object: 'automated_email',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Read automated emails',
    action: 'read',
    object: 'automated_email',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Edit automated emails',
    action: 'edit',
    object: 'automated_email',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Add automated emails',
    action: 'add',
    object: 'automated_email',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Delete automated emails',
    action: 'destroy',
    object: 'automated_email',
}, ['Administrator', 'Admin Integration']));
