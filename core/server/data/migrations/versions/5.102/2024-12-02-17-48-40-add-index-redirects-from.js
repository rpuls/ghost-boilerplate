"use strict";
// For information on writing migrations, see https://www.notion.so/ghost/Database-migrations-eb5b78c435d741d2b34a582d57c24253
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
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const commands_1 = require("../../../schema/commands");
const errors = __importStar(require("@tryghost/errors"));
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Adding index to redirects.from');
    const columnInfo = await knex('redirects').columnInfo('from');
    // knex is wrong; it's returning a string not a number so we re-cast it to satisfy the type checker
    if (columnInfo.maxLength.toString() !== '191') {
        logging_1.default.error(`Column length is not 191. Ensure the previous migration has been applied successfully. Column info: ${JSON.stringify(columnInfo)}`);
        throw new errors.MigrationError({
            message: 'Column length is not 191. Ensure the previous migration has been applied successfully.',
        });
    }
    await (0, commands_1.addIndex)('redirects', ['from'], knex);
}, async function down(knex) {
    logging_1.default.info('Removing index from redirects.from');
    try {
        await (0, commands_1.dropIndex)('redirects', ['from'], knex);
    }
    catch (error) {
        logging_1.default.error(`Error removing index from redirects.from: ${error}`);
    }
});
