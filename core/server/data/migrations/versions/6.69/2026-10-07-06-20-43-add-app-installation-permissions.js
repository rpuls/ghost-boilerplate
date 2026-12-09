"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
const RESOURCE = 'app_installation';
// An app acts with the access of the staff user who is signed in, so only
// Administrators (and the Owner, who needs no grant) manage apps. Integrations get none.
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addPermissionWithRoles)({
    name: 'Browse app installations',
    action: 'browse',
    object: RESOURCE,
}, ['Administrator']), (0, utils_1.addPermissionWithRoles)({
    name: 'Read app installations',
    action: 'read',
    object: RESOURCE,
}, ['Administrator']), (0, utils_1.addPermissionWithRoles)({
    name: 'Add app installations',
    action: 'add',
    object: RESOURCE,
}, ['Administrator']), (0, utils_1.addPermissionWithRoles)({
    name: 'Delete app installations',
    action: 'destroy',
    object: RESOURCE,
}, ['Administrator']));
