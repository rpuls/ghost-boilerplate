"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddIndexMigration)('comments', [
    'created_at',
    'status',
    'member_id',
    'post_id',
]);
