"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('users', 'free_member_signup_notification', {
    type: 'boolean',
    nullable: false,
    defaultTo: true,
}), (0, utils_1.createAddColumnMigration)('users', 'paid_subscription_canceled_notification', {
    type: 'boolean',
    nullable: false,
    defaultTo: false,
}), (0, utils_1.createAddColumnMigration)('users', 'paid_subscription_started_notification', {
    type: 'boolean',
    nullable: false,
    defaultTo: true,
}));
