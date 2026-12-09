"use strict";
// For information on writing migrations, see https://www.notion.so/ghost/Database-migrations-eb5b78c435d741d2b34a582d57c24253
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('post_revisions', 'post_status', {
    type: 'string',
    maxlength: 50,
    nullable: true,
    defaultTo: 'draft',
}), (0, utils_1.createAddColumnMigration)('post_revisions', 'reason', {
    type: 'string',
    maxlength: 50,
    nullable: true,
}));
