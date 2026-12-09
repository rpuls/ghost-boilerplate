"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.createAddIndexMigration)('automation_runs', ['updated_at']), (0, utils_1.createAddIndexMigration)('automation_run_steps', ['updated_at']));
