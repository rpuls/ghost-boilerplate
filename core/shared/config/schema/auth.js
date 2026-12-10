"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auth = void 0;
const zod_1 = require("zod");
const primitives_1 = require("./primitives");
const engineDescription = 'Staff authentication engine. `better-auth` is in development and needs MySQL; on SQLite Ghost uses `legacy` and logs a warning.';
const legacyAuth = (0, primitives_1.knownKeys)('auth', {
    engine: zod_1.z.literal('legacy').meta({ description: engineDescription }),
});
/** Keys only Better Auth reads go here, so a legacy config cannot carry them. */
const betterAuth = (0, primitives_1.knownKeys)('auth', {
    engine: zod_1.z.literal('better-auth').meta({ description: engineDescription }),
});
/**
 * Staff authentication, a union on `engine`. The engine decides what boot
 * builds and how Express is wired. defaults.json supplies it, so it is always
 * present.
 *
 * Closed per engine: a key the chosen engine does not read, such as a Better
 * Auth option under `legacy`, is reported and stripped by `knownKeys`.
 */
exports.auth = zod_1.z.discriminatedUnion('engine', [legacyAuth, betterAuth]).meta({
    description: 'Staff authentication. Every other key depends on `engine`.',
    examples: [{ engine: 'legacy' }, { engine: 'better-auth' }],
});
