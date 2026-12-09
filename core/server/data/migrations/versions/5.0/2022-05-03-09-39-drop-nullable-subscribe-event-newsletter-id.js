"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// We need to disable foreign key checks because if MySQL is missing the STRICT_TRANS_TABLES mode, we cannot drop nullable from a foreign key
exports.default = (0, utils_1.createDropNullableMigration)('members_subscribe_events', 'newsletter_id', {
    disableForeignKeyChecks: true,
});
