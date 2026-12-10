"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// Authors cannot change post visibility, so they should not be able to manage gift
// links either. Drop the over-broad grant added in the original gift links rollout.
exports.default = (0, utils_1.removePermissionFromRole)({
    permission: 'Manage gift links',
    role: 'Author',
});
