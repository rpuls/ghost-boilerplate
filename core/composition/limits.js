"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getLimitService = getLimitService;
const index_1 = require("./index");
/**
 * Returns Ghost's limit service, and throws until boot has registered it in
 * the shared phase. Call it when checking a limit, not when a file loads.
 *
 * Transitional: only the files listed against this accessor in
 * `.dependency-cruiser-known-violations.json` may import it. A `defineService`
 * root receives `limits` from boot instead.
 */
function getLimitService() {
    return (0, index_1.read)('limits');
}
