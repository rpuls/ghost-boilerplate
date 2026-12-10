"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSenderPolicy = getSenderPolicy;
const index_1 = require("./index");
/**
 * Returns Ghost's sender policy, and throws until boot has registered the mail
 * module in the shared phase. Call it when sending or validating an address,
 * not when a file loads.
 *
 * Transitional: only the files listed against this accessor in
 * `.dependency-cruiser-known-violations.json` may import it. A `defineService`
 * root receives `mail` from boot instead.
 */
function getSenderPolicy() {
    return (0, index_1.read)('mail').senderPolicy;
}
