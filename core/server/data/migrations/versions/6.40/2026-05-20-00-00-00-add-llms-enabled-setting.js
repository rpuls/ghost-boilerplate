"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addSetting)({
    key: 'llms_enabled',
    value: 'true',
    type: 'boolean',
    group: 'site',
});
