"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// What each manifest row differs by from the approved manifest when it was added, as JSON.
// Rows added before are filled in by the backfill that follows.
exports.default = (0, utils_1.createAddColumnMigration)('app_installation_manifests', 'changes', {
    type: 'text',
    maxlength: 65535,
    nullable: false,
});
