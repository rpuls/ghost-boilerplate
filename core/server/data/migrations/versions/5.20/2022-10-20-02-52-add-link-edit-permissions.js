"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addPermissionWithRoles)({
    name: 'Edit links',
    action: 'edit',
    object: 'link',
}, ['Administrator', 'Admin Integration']);
