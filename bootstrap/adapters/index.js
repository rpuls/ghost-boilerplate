"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.provideAdapterManager = provideAdapterManager;
const adapter_paths_1 = require("./adapter-paths");
const config_1 = require("./config");
// The manager lives on globalThis, which each worker thread has its own of,
// under a Symbol.for key, so that a source and a compiled copy of this module
// in one thread return the same manager. Boot registers it in Core's bridge,
// which rejects a second one.
const managerKey = Symbol.for('ghost/bootstrap/adapters:manager');
/**
 * Returns Ghost's configured adapter manager: Foundation's generic loading,
 * validation and instance management, composed with Ghost's adapter registry,
 * search paths, module loader and configuration. Built the first time it is
 * called and the same manager, with its cached adapters, on every later call.
 *
 * `getAdapter` resolves the active adapter and its options from config on each
 * call, so runtime config changes are always reflected. Boot validates the
 * configured adapters with `init()`.
 */
function provideAdapterManager() {
    const slot = globalThis;
    if (!slot[managerKey]) {
        // Required on call, so importing bootstrap loads no config and no adapter
        // base packages, some of which load @tryghost/logging on import.
        const { AdapterManager: Manager, } = require('#foundation/adapter-manager');
        const { baseClasses } = require('./base-classes');
        const config = require('../../core/shared/config');
        slot[managerKey] = new Manager({
            // Adapters are required from here, inside the ghost package, so a bare
            // name resolves through Ghost's own node_modules.
            loadAdapterFromPath: require,
            getConfig: () => (0, config_1.normalizeAdapterConfig)(config),
            pathsToAdapters: (0, adapter_paths_1.buildAdapterPaths)(config),
            baseClasses,
        });
    }
    return slot[managerKey];
}
