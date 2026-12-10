"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_info_1 = __importDefault(require("@tryghost/database-info"));
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const nullableMigration = (0, utils_1.createSetNullableMigration)('automations', 'slug');
exports.default = {
    ...nullableMigration,
    async down(config) {
        logging_1.default.info('Backfilling null automations.slug values with random IDs');
        const connection = config.transacting || config.connection;
        const randomId = database_info_1.default.isSQLite(connection) ? 'hex(randomblob(64))' : 'UUID()';
        await connection('automations').whereNull('slug').update('slug', connection.raw(randomId));
        logging_1.default.info('Making automations.slug required');
        await nullableMigration.down(config);
    },
};
