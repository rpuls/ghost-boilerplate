"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addSetting)({
    key: 'transistor_portal_enabled',
    value: 'true',
    type: 'boolean',
    group: 'transistor',
    flags: 'PUBLIC',
}), (0, utils_1.addSetting)({
    key: 'transistor_portal_heading',
    value: 'Podcasts',
    type: 'string',
    group: 'transistor',
    flags: 'PUBLIC',
}), (0, utils_1.addSetting)({
    key: 'transistor_portal_description',
    value: 'Access your private podcast feed',
    type: 'string',
    group: 'transistor',
    flags: 'PUBLIC',
}), (0, utils_1.addSetting)({
    key: 'transistor_portal_button_text',
    value: 'View',
    type: 'string',
    group: 'transistor',
    flags: 'PUBLIC',
}), (0, utils_1.addSetting)({
    key: 'transistor_portal_url_template',
    value: 'https://partner.transistor.fm/ghost/{memberUuid}',
    type: 'string',
    group: 'transistor',
    flags: 'PUBLIC',
}));
