"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const FROM_TABLE = 'welcome_email_automations';
const TO_TABLE = 'automations';
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(connection) {
    const fromExists = await connection.schema.hasTable(FROM_TABLE);
    const toExists = await connection.schema.hasTable(TO_TABLE);
    if (toExists) {
        logging_1.default.warn(`Skipping renaming table: ${TO_TABLE} already exists`);
        return;
    }
    if (!fromExists) {
        logging_1.default.warn(`Skipping renaming table: ${FROM_TABLE} does not exist`);
        return;
    }
    logging_1.default.info(`Renaming table: ${FROM_TABLE} -> ${TO_TABLE}`);
    await connection.schema.renameTable(FROM_TABLE, TO_TABLE);
}, async function down(connection) {
    const fromExists = await connection.schema.hasTable(FROM_TABLE);
    const toExists = await connection.schema.hasTable(TO_TABLE);
    if (fromExists) {
        logging_1.default.warn(`Skipping renaming table: ${FROM_TABLE} already exists`);
        return;
    }
    if (!toExists) {
        logging_1.default.warn(`Skipping renaming table: ${TO_TABLE} does not exist`);
        return;
    }
    logging_1.default.info(`Renaming table: ${TO_TABLE} -> ${FROM_TABLE}`);
    await connection.schema.renameTable(TO_TABLE, FROM_TABLE);
});
