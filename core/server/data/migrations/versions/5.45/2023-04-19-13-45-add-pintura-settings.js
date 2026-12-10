"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addSetting)({
    key: 'pintura',
    value: 'false',
    type: 'boolean',
    group: 'pintura',
}), (0, utils_1.addSetting)({
    key: 'pintura_js_url',
    value: null,
    type: 'string',
    group: 'pintura',
}), (0, utils_1.addSetting)({
    key: 'pintura_css_url',
    value: null,
    type: 'string',
    group: 'pintura',
}));
