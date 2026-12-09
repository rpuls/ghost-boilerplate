"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// Content import (the CSV posts importer) is restricted to Administrators
// (the Owner bypasses permission checks) and the self-serve migrator's
// integration, mirroring the existing db importContent permissions.
exports.default = (0, utils_1.addPermissionWithRoles)({
    name: 'Import content',
    action: 'importContent',
    object: 'content_import',
}, ['Administrator', 'Self-Serve Migration Integration']);
