"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addPermissionWithRoles)({
    name: 'Flush gift deliveries',
    action: 'flushDeliveries',
    object: 'gift',
}, ['Scheduler Integration']);
