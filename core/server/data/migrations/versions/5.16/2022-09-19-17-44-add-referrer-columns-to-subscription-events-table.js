"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('members_subscription_created_events', 'referrer_source', {
    type: 'string',
    maxlength: 191,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('members_subscription_created_events', 'referrer_medium', {
    type: 'string',
    maxlength: 191,
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('members_subscription_created_events', 'referrer_url', {
    type: 'string',
    maxlength: 2000,
    nullable: true,
}));
