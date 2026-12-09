"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
const RESOURCE = 'member_custom_field';
// Administrators and Admin Integrations define fields; Super Editors can read
// definitions so they can set values (values ride on the existing `member` edit
// permission). Other roles get no access to field definitions.
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addPermissionWithRoles)({
    name: 'Browse member custom fields',
    action: 'browse',
    object: RESOURCE,
}, ['Administrator', 'Admin Integration', 'Super Editor']), (0, utils_1.addPermissionWithRoles)({
    name: 'Read member custom fields',
    action: 'read',
    object: RESOURCE,
}, ['Administrator', 'Admin Integration', 'Super Editor']), (0, utils_1.addPermissionWithRoles)({
    name: 'Add member custom fields',
    action: 'add',
    object: RESOURCE,
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Edit member custom fields',
    action: 'edit',
    object: RESOURCE,
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Delete member custom fields',
    action: 'destroy',
    object: RESOURCE,
}, ['Administrator', 'Admin Integration']));
