"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addPermissionWithRoles)({
    name: 'Import database',
    action: 'importContent',
    object: 'db',
}, ['Self-Serve Migration Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Add Members',
    action: 'add',
    object: 'member',
}, ['Self-Serve Migration Integration']), (0, utils_1.addPermissionWithRoles)({
    name: 'Read tags',
    action: 'read',
    object: 'tag',
}, ['Self-Serve Migration Integration']));
