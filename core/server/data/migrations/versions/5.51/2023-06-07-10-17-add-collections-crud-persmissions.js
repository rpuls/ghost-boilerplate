"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addPermissionWithRoles)({
    name: 'Browse collections',
    action: 'browse',
    object: 'collection',
}, ['Administrator', 'Admin Integration', 'Editor', 'Author', 'Contributor']), (0, utils_1.addPermissionWithRoles)({
    name: 'Read collections',
    action: 'read',
    object: 'collection',
}, ['Administrator', 'Admin Integration', 'Editor', 'Author', 'Contributor']), (0, utils_1.addPermissionWithRoles)({
    name: 'Edit collections',
    action: 'edit',
    object: 'collection',
}, ['Administrator', 'Admin Integration', 'Editor']), (0, utils_1.addPermissionWithRoles)({
    name: 'Add collections',
    action: 'add',
    object: 'collection',
}, ['Administrator', 'Admin Integration', 'Editor', 'Author']), (0, utils_1.addPermissionWithRoles)({
    name: 'Delete collections',
    action: 'destroy',
    object: 'collection',
}, ['Administrator', 'Admin Integration', 'Editor']));
