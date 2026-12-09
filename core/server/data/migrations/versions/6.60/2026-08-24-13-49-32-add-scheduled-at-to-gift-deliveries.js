"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('gift_deliveries', 'scheduled_at', {
    type: 'dateTime',
    nullable: true,
}, { algorithm: 'auto' }), (0, utils_1.createAddIndexMigration)('gift_deliveries', ['status', 'scheduled_at']));
