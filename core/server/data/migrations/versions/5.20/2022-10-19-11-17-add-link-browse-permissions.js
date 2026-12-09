"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addPermissionWithRoles)({
    name: 'Browse links',
    action: 'browse',
    object: 'link',
}, ['Administrator', 'Admin Integration']);
