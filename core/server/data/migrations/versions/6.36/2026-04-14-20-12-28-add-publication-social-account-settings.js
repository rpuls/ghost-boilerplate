"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addSetting)({
    key: 'threads',
    value: null,
    type: 'string',
    group: 'site',
    flags: 'PUBLIC',
}), (0, utils_1.addSetting)({
    key: 'bluesky',
    value: null,
    type: 'string',
    group: 'site',
    flags: 'PUBLIC',
}), (0, utils_1.addSetting)({
    key: 'mastodon',
    value: null,
    type: 'string',
    group: 'site',
    flags: 'PUBLIC',
}), (0, utils_1.addSetting)({
    key: 'tiktok',
    value: null,
    type: 'string',
    group: 'site',
    flags: 'PUBLIC',
}), (0, utils_1.addSetting)({
    key: 'youtube',
    value: null,
    type: 'string',
    group: 'site',
    flags: 'PUBLIC',
}), (0, utils_1.addSetting)({
    key: 'instagram',
    value: null,
    type: 'string',
    group: 'site',
    flags: 'PUBLIC',
}), (0, utils_1.addSetting)({
    key: 'linkedin',
    value: null,
    type: 'string',
    group: 'site',
    flags: 'PUBLIC',
}));
