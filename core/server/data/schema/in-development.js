"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.IN_DEVELOPMENT_TABLES = void 0;
exports.isInDevelopmentTable = isInDevelopmentTable;
exports.shouldCreateInDevelopmentTables = shouldCreateInDevelopmentTables;
exports.getInDevelopmentTables = getInDevelopmentTables;
exports.getTablesToCreate = getTablesToCreate;
exports.createMissingInDevelopmentTables = createMissingInDevelopmentTables;
exports.rebuildInDevelopmentTables = rebuildInDevelopmentTables;
const logging_1 = __importDefault(require("@tryghost/logging"));
const config_1 = __importDefault(require("../../../shared/config"));
const commands = __importStar(require("./commands"));
const schema_1 = __importDefault(require("./schema"));
/**
 * Tables listed here are defined in `schema.ts` but are still being iterated on.
 *
 * - `knex-migrator init` only creates them in the development and testing
 *   environments, and only while `createInDevelopmentTables` is enabled in
 *   config, so production databases never contain them.
 * - Boot creates any that are missing from an existing development database.
 * - They need no versioned migration and are left out of the schema integrity
 *   hash, so their definition can change freely.
 *
 * Once a table's definition is final, remove it from this list and add the
 * versioned migration that creates it.
 *
 * Code that reads or writes these tables must stay dormant wherever the tables
 * are not created.
 */
exports.IN_DEVELOPMENT_TABLES = ['user_two_factors'];
function isInDevelopmentTable(tableName) {
    return exports.IN_DEVELOPMENT_TABLES.includes(tableName);
}
/**
 * Only development and testing databases may contain in-development tables,
 * whatever the config says, so a misconfigured production site can't create
 * tables that have no migrations
 */
function shouldCreateInDevelopmentTables() {
    const env = config_1.default.get('env');
    const isDevelopmentOrTesting = env === 'development' || env.startsWith('testing');
    return isDevelopmentOrTesting && config_1.default.get('createInDevelopmentTables') === true;
}
/**
 * The in-development tables, in the order they appear in `schema.ts`
 */
function getInDevelopmentTables() {
    return Object.keys(schema_1.default).filter(isInDevelopmentTable);
}
/**
 * The tables `knex-migrator init` should create in the current environment
 */
function getTablesToCreate() {
    const includeInDevelopment = shouldCreateInDevelopmentTables();
    return Object.keys(schema_1.default).filter((tableName) => includeInDevelopment || !isInDevelopmentTable(tableName));
}
/**
 * Creates in-development tables missing from an already initialised database
 */
async function createMissingInDevelopmentTables(knex) {
    if (!shouldCreateInDevelopmentTables()) {
        return;
    }
    const tables = getInDevelopmentTables();
    if (!tables.length) {
        return;
    }
    const existingTables = await commands.getTables(knex);
    for (const tableName of tables) {
        if (!existingTables.includes(tableName)) {
            logging_1.default.info(`Creating in-development table: ${tableName}`);
            await commands.createTable(tableName, knex);
        }
    }
}
/**
 * Drops and recreates every in-development table, discarding its data, so the
 * database picks up changes to their definitions in `schema.ts`
 */
async function rebuildInDevelopmentTables(knex) {
    if (!shouldCreateInDevelopmentTables()) {
        logging_1.default.warn('In-development tables are disabled in this environment (createInDevelopmentTables)');
        return;
    }
    const tables = getInDevelopmentTables();
    // schema.ts lists each table after the tables it references, so drop in
    // reverse to remove referencing tables before the tables they point to
    for (const tableName of tables.toReversed()) {
        logging_1.default.info(`Dropping in-development table: ${tableName}`);
        await commands.deleteTable(tableName, knex);
    }
    for (const tableName of tables) {
        logging_1.default.info(`Creating in-development table: ${tableName}`);
        await commands.createTable(tableName, knex);
    }
}
