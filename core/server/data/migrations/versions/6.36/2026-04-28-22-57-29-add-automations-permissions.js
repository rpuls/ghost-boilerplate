"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addPermissionWithRoles)({
    name: 'Browse automations',
    action: 'browse',
    object: 'automation',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Read automations',
    action: 'read',
    object: 'automation',
}, ['Administrator', 'Admin Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Edit automations',
    action: 'edit',
    object: 'automation',
}, ['Administrator', 'Admin Integration']));
