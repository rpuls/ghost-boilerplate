"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StripeAttribution = exports.AttributionMetadata = void 0;
const zod_1 = require("zod");
const case_keys_1 = require("../../lib/case-keys");
const attribution_1 = require("../../lib/db-types/attribution");
const text_1 = require("../../lib/db-types/text");
/** Stripe refuses a metadata value over 500 characters, so each is cut to fit. */
const MetadataValue = (0, text_1.fitted)(500).optional();
/**
 * As Ghost writes attribution into a subscription's or a donation session's metadata, and as a
 * session opened before Ghost kept pending checkouts carries it.
 */
const AttributionKeys = zod_1.z.object({
    attribution_id: MetadataValue,
    attribution_url: MetadataValue,
    attribution_type: MetadataValue,
    referrer_source: MetadataValue,
    referrer_medium: MetadataValue,
    referrer_url: MetadataValue,
    utm_source: MetadataValue,
    utm_medium: MetadataValue,
    utm_campaign: MetadataValue,
    utm_term: MetadataValue,
    utm_content: MetadataValue,
});
/** Metadata that holds attribution among other keys. */
exports.AttributionMetadata = AttributionKeys.loose();
/**
 * Reads only the attribution keys, as a client's own keys pass on into the same metadata. Writing
 * leaves out each part Ghost doesn't know, as Stripe reads an empty value as removing its key.
 */
exports.StripeAttribution = zod_1.z.codec(AttributionKeys, attribution_1.Attribution, {
    decode: ({ attribution_id: id, attribution_url: url, attribution_type: type, ...rest }) => ({
        id,
        url,
        type,
        ...(0, case_keys_1.camelKeys)(rest),
    }),
    encode: (attribution) => Object.fromEntries(Object.entries(attribution_1.AttributionColumns.parse(attribution)).filter((entry) => entry[1] !== null)),
});
