"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OutboxRelay = void 0;
const errors_1 = __importDefault(require("@tryghost/errors"));
class OutboxRelay {
    #outbox;
    #backend;
    #handles;
    #logging;
    #sentry;
    #pollIntervalMs;
    #submissionTimeoutMs;
    #retryDelayMs;
    #running = false;
    #loop;
    #wake;
    #woken = false;
    constructor({ outbox, backend, handles = () => true, logging, sentry, pollIntervalMs, submissionTimeoutMs, retryDelayMs, }) {
        this.#outbox = outbox;
        this.#backend = backend;
        this.#handles = handles;
        this.#logging = logging;
        this.#sentry = sentry;
        this.#pollIntervalMs = pollIntervalMs;
        this.#submissionTimeoutMs = submissionTimeoutMs;
        this.#retryDelayMs = retryDelayMs;
    }
    start() {
        if (this.#running) {
            return;
        }
        this.#running = true;
        this.#loop = this.#run();
    }
    // Drains now instead of at the next poll. A wake-up during a drain makes
    // the relay drain again, since the drain may have looked before the row
    // committed.
    wake() {
        this.#woken = true;
        this.#wake?.();
    }
    async stop() {
        this.#running = false;
        this.#wake?.();
        await this.#loop;
        this.#loop = undefined;
    }
    async #run() {
        // Nothing wakes the relay for a retry, so it sleeps only until the
        // latest one is due, even across drains started by a wake-up; one drain
        // then retries every row that failed before it
        let retryDueAt;
        while (this.#running) {
            this.#woken = false;
            if (retryDueAt !== undefined && Date.now() >= retryDueAt) {
                retryDueAt = undefined;
            }
            if (await this.#drain()) {
                retryDueAt = Date.now() + this.#retryDelayMs;
            }
            if (!this.#running) {
                break;
            }
            const untilRetry = retryDueAt === undefined ? this.#pollIntervalMs : Math.max(0, retryDueAt - Date.now());
            await this.#sleep(Math.min(this.#pollIntervalMs, untilRetry));
        }
    }
    // Resolves true when a claim or a hand-off failed and needs a retry
    async #drain() {
        let failed = false;
        while (this.#running) {
            let outcome;
            try {
                outcome = await this.#outbox.processNext((id, envelope) => this.#submit(id, envelope), {
                    retryDelayMs: this.#retryDelayMs,
                });
            }
            catch (error) {
                this.#logging.error('[Jobs Outbox] relay failed while processing a row; it stays in the outbox and will be retried', error);
                this.#sentry?.captureException(error);
                return true;
            }
            if (outcome.status === 'idle') {
                return failed;
            }
            if (outcome.status === 'delivered') {
                // created_at is stored floored to the second, so this reads up to 1s high
                const lagMs = Date.now() - outcome.createdAt.getTime();
                this.#logging.info({
                    system: {
                        event: 'jobs_outbox.handed_off',
                        dispatch_id: outcome.id,
                        job_type: outcome.type,
                        outbox_lag_ms: lagMs,
                    },
                }, `[Jobs Outbox] Handed off ${outcome.type} (dispatch ${outcome.id}) after ${lagMs}ms`);
            }
            if (outcome.status === 'failed') {
                failed = true;
                this.#logging.error(`[Jobs Outbox] submission failed for dispatch ${outcome.id}; retrying later`, outcome.error);
                this.#sentry?.captureException(outcome.error, { tags: { dispatch_id: outcome.id } });
            }
        }
        return failed;
    }
    #submit(id, envelope) {
        const type = envelope.payload.job.type;
        if (!this.#handles(type)) {
            return Promise.reject(new errors_1.default.IncorrectUsageError({
                message: `No handler registered in this process for job type "${type}"; leaving it in the outbox.`,
            }));
        }
        const submission = Promise.resolve(this.#backend.enqueue(id, envelope));
        let timer;
        const timeout = new Promise((_resolve, reject) => {
            timer = setTimeout(() => {
                reject(new errors_1.default.InternalServerError({
                    message: `Jobs outbox submission timed out after ${this.#submissionTimeoutMs}ms`,
                }));
            }, this.#submissionTimeoutMs);
        });
        return Promise.race([submission, timeout]).finally(() => {
            clearTimeout(timer);
        });
    }
    #sleep(ms) {
        if (this.#woken) {
            return Promise.resolve();
        }
        return new Promise((resolve) => {
            const timer = setTimeout(() => {
                this.#wake = undefined;
                resolve();
            }, ms);
            this.#wake = () => {
                clearTimeout(timer);
                this.#wake = undefined;
                resolve();
            };
        });
    }
}
exports.OutboxRelay = OutboxRelay;
