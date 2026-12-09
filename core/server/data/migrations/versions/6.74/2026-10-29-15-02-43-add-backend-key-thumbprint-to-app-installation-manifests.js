"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('app_installation_manifests', 'backend_key_thumbprint', {
    type: 'string',
    maxlength: 64,
    nullable: false,
});
