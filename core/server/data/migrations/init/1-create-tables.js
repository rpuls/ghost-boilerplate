"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = void 0;
const schema_1 = require("../../schema");
const logging_1 = __importDefault(require("@tryghost/logging"));
const up = async (options) => {
    const connection = options.connection;
    const existingTables = await schema_1.commands.getTables(connection);
    // In-development tables are only created where config enables them, see
    // schema/in-development.ts
    const tablesToCreate = schema_1.inDevelopment.getTablesToCreate();
    const missingTables = tablesToCreate.filter((t) => !existingTables.includes(t));
    for (const table of missingTables) {
        logging_1.default.info('Creating table: ' + table);
        await schema_1.commands.createTable(table, connection);
    }
    // Create views after tables exist. View creation is idempotent
    // (createViewOrReplace) so adding a new view to views.js does not require
    // a new init script — and crucially, no init script can be added because
    // that triggers knex-migrator's init() flow on upgrades, which records
    // all unapplied versioned migrations as applied WITHOUT running them.
    // Existing installs receive new views via versioned migrations.
    for (const [name, sql] of Object.entries(schema_1.views)) {
        logging_1.default.info('Creating view: ' + name);
        await schema_1.commands.createViewOrReplace(name, sql, connection);
    }
};
exports.up = up;
/**
 @TODO: This works, but is very dangerous in the current state of the knex-migrator v3.
 @TODO: Decide if we should enable or delete this
 module.exports.down = async (options) => {
        var connection = options.connection;

        // Reference between tables!
        schemaTables.reverse();
        for (const table of schemaTables) {
            logging.info('Drop table: ' + table);
            await commands.deleteTable(table, connection);
        }
    };
 */
