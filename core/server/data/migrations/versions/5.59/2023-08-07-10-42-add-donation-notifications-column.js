"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('users', 'donation_notifications', {
    type: 'boolean',
    nullable: false,
    defaultTo: true,
});
