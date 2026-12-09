"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// @ts-expect-error empty column definition; down is replaced below
const migration = (0, utils_1.createDropColumnMigration)('posts', 'author_id', {});
migration.down = async () => {
    // noop - major version migrations are not backwards compatible
};
exports.default = migration;
