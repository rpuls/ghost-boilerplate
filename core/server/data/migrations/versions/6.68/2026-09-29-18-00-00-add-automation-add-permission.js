"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addPermissionWithRoles)({
    name: 'Add automations',
    action: 'add',
    object: 'automation',
}, ['Administrator', 'Admin Integration']);
