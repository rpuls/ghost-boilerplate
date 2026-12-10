"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)(
// Per-post create/read/reset — Admin/Editor/Super Editor/Author (Owner inherits all
// permissions). Authors are limited to their own posts; that ownership check lives in
// the gift_links API endpoint, not in the role grant.
(0, utils_1.addPermissionWithRoles)({
    name: 'Manage gift links',
    action: 'manage',
    object: 'gift_link',
}, ['Administrator', 'Editor', 'Super Editor', 'Author']), 
// Site-wide reset-all — Admin only (Owner inherits all permissions), tighter than per-post
(0, utils_1.addPermissionWithRoles)({
    name: 'Reset all gift links',
    action: 'resetAll',
    object: 'gift_link',
}, ['Administrator']));
