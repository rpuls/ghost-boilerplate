"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addSetting)({
    key: 'portal_signup_gift_promotion',
    value: 'true',
    type: 'boolean',
    group: 'portal',
}), (0, utils_1.addSetting)({
    key: 'portal_account_gift_promotion',
    value: 'true',
    type: 'boolean',
    group: 'portal',
}));
