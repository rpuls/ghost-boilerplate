"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addSetting)({
    key: 'require_email_mfa',
    value: 'false',
    type: 'boolean',
    group: 'security',
});
