"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addPermissionWithRoles)({
    name: 'Browse comments',
    action: 'browse',
    object: 'comment',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Read comments',
    action: 'read',
    object: 'comment',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Edit comments',
    action: 'edit',
    object: 'comment',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Add comments',
    action: 'add',
    object: 'comment',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Delete comments',
    action: 'destroy',
    object: 'comment',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Moderate comments',
    action: 'moderate',
    object: 'comment',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Like comments',
    action: 'like',
    object: 'comment',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Unlike comments',
    action: 'unlike',
    object: 'comment',
}, ['Administrator', 'Admin Integration']));
