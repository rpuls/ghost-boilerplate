"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
const addColumn = (table, name, definition) => (0, utils_1.createAddColumnMigration)(table, name, definition, { algorithm: 'auto' });
exports.default = (0, utils_1.combineNonTransactionalMigrations)(addColumn('emails', 'preflight_email_count', { type: 'integer', nullable: true, unsigned: true }), addColumn('emails', 'candidate_count', { type: 'integer', nullable: true, unsigned: true }), addColumn('emails', 'preparation_excluded_count', {
    type: 'integer',
    nullable: true,
    unsigned: true,
}), addColumn('emails', 'prepared_at', { type: 'dateTime', nullable: true }), addColumn('email_batches', 'recipient_count', {
    type: 'integer',
    nullable: true,
    unsigned: true,
}), addColumn('email_batches', 'submission_excluded_count', {
    type: 'integer',
    nullable: true,
    unsigned: true,
}), addColumn('email_batches', 'submitted_count', {
    type: 'integer',
    nullable: true,
    unsigned: true,
}));
