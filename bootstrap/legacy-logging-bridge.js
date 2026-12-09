"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerLegacyLogger = registerLegacyLogger;
/**
 * Legacy logging bridge.
 *
 * This file exists only because code in `ghost/` still loads
 * `@tryghost/logging` directly, and that import returns one logger per thread
 * from a global registry instead of receiving the logger composition built.
 * It registers the composed logger in that registry, so direct imports and
 * injected consumers share one logger per thread.
 *
 * Delete this file when no code in `ghost/` loads `@tryghost/logging`
 * directly. Composition then hands the logger it builds to its consumers and
 * registers nothing.
 */
const errors_1 = __importDefault(require("@tryghost/errors"));
// The factory entry point builds no logger and reads no configuration on
// import, unlike `@tryghost/logging` itself.
const factory_1 = __importDefault(require("@tryghost/logging/factory"));
// The logger registerLegacyLogger() registered for this thread. It lives on
// globalThis, which each worker thread has its own of, under a Symbol.for key
// so that a source and a compiled copy of this module in one thread agree on
// it.
const registeredKey = Symbol.for('ghost/bootstrap/legacy-logging-bridge:registered');
/**
 * Returns this thread's logger, building it with `build` the first time and
 * registering it as the one `require('@tryghost/logging')` returns. A later
 * call returns the same logger without calling `build`, because Ghost boots
 * more than once in one test process.
 *
 * Throws if this thread already has a logger that this bridge did not
 * register: something loaded `@tryghost/logging` first, and that logger was
 * not built by `build`. Register the logger before anything loads it.
 */
function registerLegacyLogger(build) {
    const slot = globalThis;
    const existing = factory_1.default.getInstance();
    if (existing) {
        if (existing === slot[registeredKey]) {
            return existing;
        }
        throw new errors_1.default.IncorrectUsageError({
            message: 'Something loaded @tryghost/logging before boot provided the logger, so this thread already has a logger that was not built from the logging configuration. Provide the logger before anything loads @tryghost/logging.',
        });
    }
    const logger = factory_1.default.setInstance(build());
    slot[registeredKey] = logger;
    return logger;
}
