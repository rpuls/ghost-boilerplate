"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addPermissionToRole)({
    permission: 'Browse labels',
    role: 'Author',
}), (0, utils_1.addPermissionToRole)({
    permission: 'Read labels',
    role: 'Author',
}));
