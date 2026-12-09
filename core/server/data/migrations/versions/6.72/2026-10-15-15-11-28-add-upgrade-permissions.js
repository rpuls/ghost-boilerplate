"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
const RESOURCE = 'upgrade';
// Only Administrators (and the Owner, who needs no grant) can request host-managed
// updates. Integrations get none.
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addPermissionWithRoles)({
    name: 'Browse upgrades',
    action: 'browse',
    object: RESOURCE,
}, ['Administrator']), (0, utils_1.addPermissionWithRoles)({
    name: 'Read upgrades',
    action: 'read',
    object: RESOURCE,
}, ['Administrator']), (0, utils_1.addPermissionWithRoles)({
    name: 'Add upgrades',
    action: 'add',
    object: RESOURCE,
}, ['Administrator']));
