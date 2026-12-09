"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.trackOutcome = trackOutcome;
exports.recordingFailure = recordingFailure;
/**
 * Runs `fn` inside a new span of `tracer`, as `track` does, and records the outcome `fn` returns
 * (see `Outcome`) in the span's attributes `result`, `reason` and `owner`. The span succeeds
 * whatever the outcome, and fails only when `fn` throws, so only an error the operation didn't
 * expect fails it, as OpenTelemetry advises for errors an operation handles. An attribute the
 * outcome sets replaces one of the same name that `fn` set.
 *
 * Built on `track` and `setAttribute` alone, so it works with any `Tracer`, including
 * OpenTelemetry's.
 */
function trackOutcome(tracer, name, fn) {
    return tracer.track(name, async (span) => {
        const outcome = await fn(span);
        span.setAttribute('result', outcome.result);
        if (outcome.result !== 'handled') {
            span.setAttribute('reason', outcome.reason);
        }
        if (outcome.result === 'refused') {
            span.setAttribute('owner', outcome.owner);
        }
        return outcome;
    });
}
/**
 * Runs `operation` inside a span. If it throws, records on `span` that the operation failed, with
 * the reason and owner `classify` gives the error (see `Failure`), as the attributes `result:
 * failed`, `reason` and `owner`, the names a reported outcome uses, then rethrows the error.
 */
async function recordingFailure(span, classify, operation) {
    try {
        return await operation();
    }
    catch (err) {
        const { reason, owner } = classify(err);
        span.setAttribute('result', 'failed');
        span.setAttribute('reason', reason);
        span.setAttribute('owner', owner);
        throw err;
    }
}
