"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('automated_email_recipients', 'track_clicks', {
    type: 'boolean',
    nullable: false,
    defaultTo: false,
}, { algorithm: 'auto' }), (0, utils_1.createAddColumnMigration)('automated_email_recipients', 'clicked_at', {
    type: 'dateTime',
    nullable: true,
}, { algorithm: 'auto' }));
