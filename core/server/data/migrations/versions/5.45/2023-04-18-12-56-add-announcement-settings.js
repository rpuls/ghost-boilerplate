"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addSetting)({
    key: 'announcement_content',
    value: null,
    type: 'string',
    flags: 'PUBLIC',
    group: 'announcement',
}), (0, utils_1.addSetting)({
    key: 'announcement_background',
    value: 'dark',
    type: 'string',
    flags: 'PUBLIC',
    group: 'announcement',
}));
