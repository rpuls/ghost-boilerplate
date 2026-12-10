"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.provideLogger = provideLogger;
const legacy_logging_bridge_1 = require("./legacy-logging-bridge");
/**
 * Returns this thread's logger, built by Foundation from `ghost/loggingrc.js`
 * the first time and the same logger on every later call.
 *
 * Call it after config has loaded and before anything loads
 * `@tryghost/logging`: direct imports then share this logger, and it throws if
 * one of them built its own first.
 */
function provideLogger() {
    return (0, legacy_logging_bridge_1.registerLegacyLogger)(() => {
        const { createLogger } = require('#foundation/logging');
        return createLogger(require('../loggingrc'));
    });
}
