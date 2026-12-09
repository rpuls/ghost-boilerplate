"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addPermissionWithRoles)({
    name: 'View active theme details',
    action: 'readActive',
    object: 'theme',
}, ['Author', 'Editor', 'Administrator', 'Admin Integration']);
