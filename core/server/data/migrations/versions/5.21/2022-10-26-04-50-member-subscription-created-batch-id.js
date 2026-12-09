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
const lodash_1 = __importDefault(require("lodash"));
const logging_1 = __importDefault(require("@tryghost/logging"));
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const utils_1 = require("../../utils");
const database_info_1 = __importDefault(require("@tryghost/database-info"));
const errors = __importStar(require("@tryghost/errors"));
// This migration links together members_created_events and members_subscription_created_events
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    if (database_info_1.default.isSQLite(knex)) {
        logging_1.default.info('Skipped linking members_created_events and members_subscription_created_events on SQLite');
        return;
    }
    // All events that happened within 15 minutes of each other will be linked
    const rows = await knex('members_created_events as m')
        .select('m.id as m_id', 's.id as s_id', 'm.member_id as member_id', 's.subscription_id as subscription_id')
        .join('members_subscription_created_events AS s', 's.member_id', 'm.member_id')
        .whereRaw('TIMESTAMPDIFF(MINUTE, s.created_at, m.created_at) between -15 and 15');
    if (!rows.length) {
        logging_1.default.info('Did not find linkable members_created_events and members_subscription_created_events');
        return;
    }
    // Attach a unique id to each row
    // eslint-disable-next-line no-restricted-syntax
    for (const row of rows) {
        row.batch_id = (0, bson_objectid_1.default)().toHexString();
    }
    // Create batches (insertBatch doesn't support the onConflict option)
    const batches = lodash_1.default.chunk(rows, 1000);
    // eslint-disable-next-line no-restricted-syntax
    for (const batch of batches) {
        // Update the members_created_events table using INSERT ON DUPLICATE KEY UPDATE trick
        const response1 = await knex('members_created_events')
            .insert(batch.map((r) => {
            return {
                id: r.m_id,
                batch_id: r.batch_id,
                member_id: r.member_id, // added to make the insert work
                source: '', // added to make the insert work
                created_at: knex.raw('NOW()'), // added to make the insert work
            };
        }))
            .onConflict('id')
            .merge(['batch_id']);
        if (response1[0] !== 0) {
            logging_1.default.error(`Inserted ${response1[0]} members_created_events, expected 0`);
            throw new errors.InternalServerError({
                message: 'Rolling back',
            });
        }
        const response2 = await knex('members_subscription_created_events')
            .insert(batch.map((r) => {
            return {
                id: r.s_id,
                batch_id: r.batch_id,
                member_id: r.member_id, // added to make the insert work
                subscription_id: r.subscription_id, // added to make the insert work
                created_at: knex.raw('NOW()'), // added to make the insert work
            };
        }))
            .onConflict('id')
            .merge(['batch_id']);
        if (response2[0] !== 0) {
            logging_1.default.error(`Inserted ${response2[0]} members_subscription_created_events, expected 0`);
            throw new errors.InternalServerError({
                message: 'Rolling back',
            });
        }
    }
    logging_1.default.info(`Linked ${rows.length} members_created_events and members_subscription_created_events`);
}, async function down() {
    // noop
});
