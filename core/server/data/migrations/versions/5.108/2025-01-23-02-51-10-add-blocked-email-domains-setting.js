"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addSetting)({
    key: 'blocked_email_domains',
    value: '[]',
    type: 'array',
    group: 'members',
});
