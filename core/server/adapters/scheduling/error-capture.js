"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.withErrorCapture = withErrorCapture;
const logging_1 = __importDefault(require("@tryghost/logging"));
// TODO: replace with dependency injection once the sentry module is TS
// @ts-expect-error This module lacks type definitions.
const sentry_1 = __importDefault(require("../../../shared/sentry"));
/**
 * Job URLs carry a signed admin token in their query string which stays valid
 * for hours after the scheduled time, so only the path is safe to report.
 */
function redactToken(url) {
    return url.split('?')[0];
}
function report(err, operation, job) {
    sentry_1.default.captureException(err);
    logging_1.default.error({
        event: { name: `scheduler.${operation}.failed` },
        err,
        url: redactToken(job.url),
        time: job.time,
    }, `Scheduler failed to ${operation} a job`);
}
/**
 * Wraps a scheduling adapter so that failures from `schedule`/`unschedule` are
 * reported by Ghost rather than by each adapter. Should work the same
 * otherwise.
 */
class ErrorCapturingSchedulingAdapter {
    #adapter;
    constructor(adapter) {
        this.#adapter = adapter;
    }
    get rescheduleOnBoot() {
        return this.#adapter.rescheduleOnBoot;
    }
    get dedupesByIdempotencyKey() {
        return this.#adapter.dedupesByIdempotencyKey;
    }
    run() {
        return this.#adapter.run();
    }
    register(rescheduler) {
        this.#adapter.register(rescheduler);
    }
    rescheduleAll(opts) {
        return this.#adapter.rescheduleAll(opts);
    }
    schedule(job) {
        return this.#capture(() => this.#adapter.schedule(job), 'schedule', job);
    }
    unschedule(job, opts) {
        return this.#capture(() => this.#adapter.unschedule(job, opts), 'unschedule', job);
    }
    async #capture(run, operation, job) {
        try {
            return await Promise.resolve(run());
        }
        catch (err) {
            report(err, operation, job);
            throw err;
        }
    }
}
function withErrorCapture(adapter) {
    return new ErrorCapturingSchedulingAdapter(adapter);
}
