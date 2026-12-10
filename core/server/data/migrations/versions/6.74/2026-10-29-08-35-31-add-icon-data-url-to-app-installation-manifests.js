"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('app_installation_manifests', 'icon_data_url', {
    type: 'text',
    maxlength: 65535,
    nullable: true,
});
