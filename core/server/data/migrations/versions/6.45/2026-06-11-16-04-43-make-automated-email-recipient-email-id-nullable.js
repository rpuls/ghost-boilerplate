"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
const nullableMigration = (0, utils_1.createSetNullableMigration)('automated_email_recipients', 'automated_email_id', { disableForeignKeyChecks: true });
exports.default = {
    config: nullableMigration.config,
    async up(config) {
        await nullableMigration.up(config);
    },
    async down(config) {
        // This should be impossible in practice, but we can't make the column required if anything is null.
        await config.transacting('automated_email_recipients').whereNull('automated_email_id').del();
        await nullableMigration.down(config);
    },
};
