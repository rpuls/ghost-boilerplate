"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WebhookStore = void 0;
const database_info_1 = __importDefault(require("@tryghost/database-info"));
const errors_1 = __importDefault(require("@tryghost/errors"));
const WEBHOOK_ID_SETTING = 'members_stripe_webhook_id';
const WEBHOOK_SECRET_SETTING = 'members_stripe_webhook_secret';
/**
 * How long a Ghost waits for another Ghost that is creating the webhook. The other Ghost holds the
 * lock for two Stripe calls, which take about a second together.
 */
const LOCK_WAIT_MS = 5000;
const asString = (value) => typeof value === 'string' && value ? value : null;
/** The id and secret of the site's Stripe webhook, which Ghost keeps in two settings. */
class WebhookStore {
    #deps;
    constructor(deps) {
        this.#deps = deps;
    }
    async get() {
        return {
            webhook_id: asString(this.#deps.settingsCache.get(WEBHOOK_ID_SETTING)),
            secret: asString(this.#deps.settingsCache.get(WEBHOOK_SECRET_SETTING)),
        };
    }
    async save(data, options = {}) {
        await this.#deps.Settings.edit([
            { key: WEBHOOK_ID_SETTING, value: data.webhook_id },
            { key: WEBHOOK_SECRET_SETTING, value: data.secret },
        ], options);
    }
    /**
     * The stored secret from the database, which holds what another Ghost saved after this Ghost's
     * settings cache loaded.
     */
    async readSecret() {
        return this.#read(WEBHOOK_SECRET_SETTING);
    }
    /** The stored webhook id from the database, for the same reason as `readSecret`. */
    async readWebhookId() {
        return this.#read(WEBHOOK_ID_SETTING);
    }
    async #read(key) {
        const setting = await this.#deps.Settings.findOne({ key });
        return asString(setting?.get('value'));
    }
    transaction(fn) {
        return this.#deps.transaction(fn);
    }
    /**
     * Locks the two settings rows for the rest of the transaction and returns the stored webhook
     * from the database, which holds what another Ghost saved while this one waited for the lock.
     */
    async getForUpdate(transacting) {
        const query = transacting('settings')
            .whereIn('key', [WEBHOOK_ID_SETTING, WEBHOOK_SECRET_SETTING])
            .orderBy('id')
            .forUpdate()
            .select('key', 'value');
        // SQLite has no row locks to wait for, and knex can't cancel its queries.
        if (database_info_1.default.isMySQL(transacting)) {
            query.timeout(this.#deps.lockWaitMs ?? LOCK_WAIT_MS, { cancel: true });
        }
        let rows;
        try {
            rows = await query;
        }
        catch (err) {
            if (err instanceof Error && err.name === 'KnexTimeoutError') {
                throw new errors_1.default.InternalServerError({
                    err,
                    message: 'Timed out waiting for another Ghost to create the Stripe webhook.',
                });
            }
            throw err;
        }
        const valueOf = (key) => asString(rows.find((row) => row.key === key)?.value);
        return { webhook_id: valueOf(WEBHOOK_ID_SETTING), secret: valueOf(WEBHOOK_SECRET_SETTING) };
    }
}
exports.WebhookStore = WebhookStore;
