"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addPermissionWithRoles)({
    name: 'Browse email design settings',
    action: 'browse',
    object: 'email_design_setting',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Read email design settings',
    action: 'read',
    object: 'email_design_setting',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Edit email design settings',
    action: 'edit',
    object: 'email_design_setting',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Add email design settings',
    action: 'add',
    object: 'email_design_setting',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Delete email design settings',
    action: 'destroy',
    object: 'email_design_setting',
}, ['Administrator', 'Admin Integration']));
