"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addPermissionWithRoles)({
    name: 'Browse recommendations',
    action: 'browse',
    object: 'recommendation',
}, ['Administrator', 'Admin Integration', 'Editor', 'Author', 'Contributor']), (0, utils_1.addPermissionWithRoles)({
    name: 'Read recommendations',
    action: 'read',
    object: 'recommendation',
}, ['Administrator', 'Admin Integration', 'Editor', 'Author', 'Contributor']), (0, utils_1.addPermissionWithRoles)({
    name: 'Edit recommendations',
    action: 'edit',
    object: 'recommendation',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Add recommendations',
    action: 'add',
    object: 'recommendation',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Delete recommendations',
    action: 'destroy',
    object: 'recommendation',
}, ['Administrator', 'Admin Integration']));
