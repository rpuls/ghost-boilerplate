"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addSetting)({
    key: 'portal_signup_terms_html',
    value: null,
    type: 'string',
    group: 'portal',
}), (0, utils_1.addSetting)({
    key: 'portal_signup_checkbox_required',
    value: 'false',
    type: 'boolean',
    group: 'portal',
}));
