"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PendingCheckoutRepository = void 0;
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const zod_1 = require("zod");
const date_1 = require("../../../lib/db-types/date");
const json_1 = require("../../../lib/db-types/json");
const models_1 = require("./models");
require("./schema");
const Payload = (0, json_1.DbJson)(models_1.PendingCheckout);
/**
 * A delete that names more ids than MySQL's `eq_range_index_dive_limit` (200) is planned from index
 * statistics, which can lose the primary key. Measured on MySQL 8.4: a delete within the limit
 * scans the whole table only while it holds a few hundred rows, which takes a few milliseconds.
 */
const DELETE_BATCH = 200;
class PendingCheckoutRepository {
    #db;
    #logging;
    #tracking;
    constructor({ db, logging, tracking, }) {
        this.#db = db;
        this.#logging = logging;
        this.#tracking = tracking;
    }
    async create(checkout) {
        const id = new bson_objectid_1.default().toHexString();
        const now = (0, date_1.databaseNow)();
        await this.#db.knex('pending_checkouts').insert({
            id,
            payload: zod_1.z.encode(Payload, checkout),
            created_at: (0, date_1.toDatabaseDate)(now),
            expires_at: (0, date_1.toDatabaseDate)(now.getTime() + models_1.PENDING_CHECKOUT_LIFETIME),
        });
        return id;
    }
    /**
     * Returns null when there's no checkout with `id`, and when there's one this version of Ghost
     * can't read, as a later version may have written before a downgrade, which is logged.
     */
    async get(id) {
        const row = await this.#db.knex('pending_checkouts').where({ id }).first('payload');
        if (!row) {
            return null;
        }
        const read = Payload.safeParse(row.payload);
        if (!read.success) {
            this.#logging.warn({
                event: { name: 'pending_checkouts.unreadable' },
                err: read.error,
                pending_checkout_id: id,
            }, "Ignored a pending checkout this version of Ghost can't read");
            return null;
        }
        return read.data;
    }
    /**
     * Deletes the expired checkouts by id, in primary key order, so two Ghost processes cleaning up at
     * once wait on each other rather than deadlock.
     */
    async cleanUp() {
        await this.#tracking.pendingCheckoutsCleanUp(async (attempt) => {
            let deleted = 0;
            let ids;
            do {
                const now = (0, date_1.toDatabaseDate)((0, date_1.databaseNow)());
                ids = await this.#db
                    .knex('pending_checkouts')
                    .where('expires_at', '<', now)
                    .orderBy('id')
                    .limit(DELETE_BATCH)
                    .pluck('id');
                deleted += await this.#db
                    .knex('pending_checkouts')
                    .whereIn('id', ids)
                    .where('expires_at', '<', now)
                    .del();
            } while (ids.length === DELETE_BATCH);
            attempt.deleted(deleted);
        });
    }
}
exports.PendingCheckoutRepository = PendingCheckoutRepository;
