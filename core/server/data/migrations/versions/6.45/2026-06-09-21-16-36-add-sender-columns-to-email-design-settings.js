"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('email_design_settings', 'sender_name', { type: 'string', maxlength: 191, nullable: true }, { algorithm: 'auto' }), (0, utils_1.createAddColumnMigration)('email_design_settings', 'sender_email', { type: 'string', maxlength: 191, nullable: true }, { algorithm: 'auto' }), (0, utils_1.createAddColumnMigration)('email_design_settings', 'sender_reply_to', { type: 'string', maxlength: 191, nullable: true }, { algorithm: 'auto' }));
