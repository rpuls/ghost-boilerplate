"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.lookupGeolocation = lookupGeolocation;
const node_net_1 = require("node:net");
const zod_1 = require("zod");
// got is ESM-only
const got = require('got').default;
// A malformed field is dropped rather than failing the whole lookup
const field = zod_1.z.string().optional().catch(undefined);
// The fields Ghost reads from a geojs.io lookup; it returns more
const Geolocation = zod_1.z.object({
    city: field,
    region: field,
    country: field,
    country_code: field,
});
/**
 * Looks an IP address up on geojs.io, a fixed host, so it needs none of
 * request-external's private-network checks. Resolves `undefined` for a
 * missing or malformed address without a request. One attempt with no
 * retries, so a geojs outage delays sign-in by at most the timeout. Rejects
 * when the lookup fails or doesn't answer with an object.
 */
async function lookupGeolocation(ip) {
    if (!ip || !(0, node_net_1.isIP)(ip)) {
        return undefined;
    }
    const response = await got(`https://get.geojs.io/v1/ip/geo/${encodeURIComponent(ip)}.json`, { timeout: { request: 500 }, retry: { limit: 0 } }).json();
    return Geolocation.parse(response);
}
