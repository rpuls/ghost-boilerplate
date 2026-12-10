"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addSetting)({
    key: 'donations_currency',
    value: 'USD',
    type: 'string',
    group: 'donations',
}), (0, utils_1.addSetting)({
    key: 'donations_suggested_amount',
    value: 0,
    type: 'number',
    group: 'donations',
}));
