"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getBetterAuth = getBetterAuth;
const index_1 = require("./index");
/**
 * Returns Better Auth's instance, and throws until boot has registered it,
 * which it does only under `auth:engine: better-auth`. Call it after boot, not
 * when a file loads.
 *
 * Transitional: only the files listed against this accessor in
 * `.dependency-cruiser-known-violations.json` may import it.
 */
function getBetterAuth() {
    return (0, index_1.read)('betterAuth');
}
