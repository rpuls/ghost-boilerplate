"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// For information on writing migrations, see https://www.notion.so/ghost/Database-migrations-eb5b78c435d741d2b34a582d57c24253
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddIndexMigration)('posts', ['type', 'status', 'updated_at']);
