"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SignedFlushScheduler = void 0;
const logging_1 = __importDefault(require("@tryghost/logging"));
const fire_and_forget_1 = require("../../../shared/fire-and-forget");
const build_signed_job_1 = require("./build-signed-job");
const get_scheduler_idempotency_key_1 = require("./get-scheduler-idempotency-key");
// The default scheduling adapter can ping up to 50ms before the scheduled
// time, and the flush queries truncate "now" to whole seconds — an exactly
// on-time job could find nothing due and be consumed without sending
// anything. Arming each job just past its second avoids that.
const FLUSH_DELAY_MS = 1000;
function normalizeTime(time) {
    return Math.floor(time / 1000) * 1000;
}
/**
 * Arms one-shot Admin API flush callbacks through the scheduling adapter,
 * deduplicated by fire time.
 */
class SignedFlushScheduler {
    #apiUrl;
    #adapter;
    #internalKeys;
    #endpoint;
    #name;
    #findScheduledTimes;
    #legacyDelaysMs;
    #scheduledTimes = new Set();
    constructor({ apiUrl, adapter, internalKeys, endpoint, name, findScheduledTimes, legacyDelaysMs = [], }) {
        this.#apiUrl = apiUrl;
        this.#adapter = adapter;
        this.#internalKeys = internalKeys;
        this.#endpoint = endpoint;
        this.#name = name;
        this.#findScheduledTimes = findScheduledTimes;
        this.#legacyDelaysMs = legacyDelaysMs;
        this.#adapter.register(this);
    }
    /**
     * Arm a flush for the given fire time. Already-due work is left to the
     * caller's recovery pass.
     */
    async scheduleAt(time, logContext = {}) {
        time = normalizeTime(time);
        const now = Date.now();
        if (time <= now) {
            return;
        }
        // Prune elapsed one-shot times so the set can't grow for the process
        // lifetime.
        for (const armed of this.#scheduledTimes) {
            if (armed <= now) {
                this.#scheduledTimes.delete(armed);
            }
        }
        if (this.#scheduledTimes.has(time)) {
            return;
        }
        try {
            const key = await this.#internalKeys.get('ghost-scheduler');
            // A concurrent call may have armed this time during the key fetch.
            if (this.#scheduledTimes.has(time)) {
                return;
            }
            const job = this.#buildJob(time, key);
            this.#scheduledTimes.add(time);
            // Silently fail. This can leave the time marked armed. The daily
            // recovery pass will handle work whose flush never ran.
            (0, fire_and_forget_1.fireAndForget)(() => this.#adapter.schedule(job));
        }
        catch (err) {
            // Key and job-construction failures must not escape into the caller.
            // Remove any marker so a later call can retry; the caller's recovery
            // pass handles the work if it does not.
            logging_1.default.error({
                event: { name: `${this.#name}_scheduler.schedule.failed` },
                err,
                ...logContext,
            }, `Failed to schedule ${this.#name.replaceAll('_', ' ')}`);
        }
    }
    /**
     * Rebuilds pending flushes under the current key, unscheduling
     * previous-key jobs during rotation; recovery handles elapsed times.
     */
    async rescheduleAll({ previousKey } = {}) {
        const currentKey = await this.#internalKeys.get('ghost-scheduler');
        const pending = await this.#findScheduledTimes();
        // On boot, unscheduling an identical URL and time would tombstone the
        // rebuilt job; only key rotation has a distinct stale URL to
        // unschedule.
        const bootstrap = !previousKey;
        // An adapter that dedupes by idempotency key already holds the boot job
        const skipUnschedule = bootstrap && this.#adapter.dedupesByIdempotencyKey === true;
        const scheduledTimes = new Set(pending.map(normalizeTime));
        this.#scheduledTimes.clear();
        for (const time of scheduledTimes) {
            if (time <= Date.now()) {
                continue;
            }
            // One bad time must not abort the rebuild (or boot).
            try {
                const job = this.#buildJob(time, currentKey);
                // Reuse the boot job so correctness doesn't depend on token
                // signing being deterministic.
                const staleJob = previousKey ? this.#buildJob(time, previousKey) : job;
                if (!skipUnschedule) {
                    (0, fire_and_forget_1.fireAndForget)(() => this.#adapter.unschedule(staleJob, { bootstrap }));
                }
                if (previousKey) {
                    for (const delayMs of this.#legacyDelaysMs) {
                        const legacyJob = this.#buildJob(time, previousKey, delayMs);
                        (0, fire_and_forget_1.fireAndForget)(() => this.#adapter.unschedule(legacyJob, { bootstrap }));
                    }
                }
                (0, fire_and_forget_1.fireAndForget)(() => this.#adapter.schedule(job));
                this.#scheduledTimes.add(time);
            }
            catch (err) {
                logging_1.default.error({
                    event: { name: `${this.#name}_scheduler.reschedule.failed` },
                    err,
                    time,
                }, `Failed to reschedule ${this.#name.replaceAll('_', ' ')}`);
            }
        }
    }
    #buildJob(time, key, delayMs = FLUSH_DELAY_MS) {
        return (0, build_signed_job_1.buildSignedJob)({
            apiUrl: this.#apiUrl,
            path: this.#endpoint,
            time: time + delayMs,
            key,
            getIdempotencyKey: (url) => (0, get_scheduler_idempotency_key_1.getSchedulerIdempotencyKey)({
                namespace: this.#name.replaceAll('_', '-'),
                date: new Date(time + delayMs),
                url,
            }),
        });
    }
}
exports.SignedFlushScheduler = SignedFlushScheduler;
