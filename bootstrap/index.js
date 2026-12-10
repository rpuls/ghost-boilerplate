"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.composition = void 0;
exports.boot = boot;
const adapters_1 = require("./adapters");
const better_auth_1 = require("./better-auth");
const logging_1 = require("./logging");
const shared_1 = require("./shared");
/**
 * What bootstrap hands `core/boot.js`: one function per thing it builds, which
 * boot calls at the phase where it becomes valid. Core declares the type.
 * Test setup uses the same functions to provide what boot would.
 */
exports.composition = {
    provideLogger: logging_1.provideLogger,
    provideAdapterManager: adapters_1.provideAdapterManager,
    startShared: shared_1.startShared,
    startBetterAuth: better_auth_1.startBetterAuth,
};
/**
 * Starts Ghost. The service boot in `core/boot.js` still runs every phase, so
 * the options, result and failure handling are exactly its own. Bootstrap
 * adds its `composition`, which boot calls from its first phase, after config
 * has loaded, to build the site dependencies it hands its services.
 */
function boot(options) {
    // Required on call, so importing bootstrap starts nothing.
    const bootGhost = require('../core/boot');
    return bootGhost({ ...options, composition: exports.composition });
}
