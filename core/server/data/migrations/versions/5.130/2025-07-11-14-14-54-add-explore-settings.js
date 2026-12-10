"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addSetting)({
    key: 'explore_ping',
    value: 'true',
    type: 'boolean',
    group: 'explore',
}), (0, utils_1.addSetting)({
    key: 'explore_ping_growth',
    value: 'false',
    type: 'boolean',
    group: 'explore',
}));
