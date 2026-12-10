"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddIndexMigration)('automation_run_steps', ['status', 'priority', 'ready_at', 'created_at', 'id'], 
// The name knex derives overruns MySQL's 64-character limit.
{ indexName: 'automation_run_steps_status_priority_ready_at_index' });
