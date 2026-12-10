"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DonationCheckoutRequest = exports.SubscriptionCheckoutRequest = void 0;
exports.readCheckoutRequest = readCheckoutRequest;
exports.startSubscriptionCheckout = startSubscriptionCheckout;
exports.donationMetadataOf = donationMetadataOf;
const errors_1 = __importDefault(require("@tryghost/errors"));
const zod_1 = require("zod");
const attribution_1 = require("../../../../lib/db-types/attribution");
const json_1 = require("../../../../lib/db-types/json");
const attribution_metadata_1 = require("../../../stripe/attribution-metadata");
const models_1 = require("../../../stripe/pending-checkouts/models");
/**
 * Besides attribution, the request keys that don't pass on to Stripe: those the Stripe webhook
 * trusts as Ghost's own, and the pages the buyer visited.
 */
const GhostMetadata = zod_1.z.looseObject({
    ghost_donation: zod_1.z.unknown().optional(),
    ghost_gift: zod_1.z.unknown().optional(),
    ghost_gift_id: zod_1.z.unknown().optional(),
    ghost_site_uuid: zod_1.z.unknown().optional(),
    ghostSignupContext: zod_1.z.unknown().optional(),
    [models_1.PENDING_CHECKOUT_KEY]: zod_1.z.unknown().optional(),
    urlHistory: zod_1.z.unknown().optional(),
});
const SubscriptionMetadata = GhostMetadata.extend({
    name: zod_1.z
        .string()
        .optional()
        .catch(undefined)
        .transform((name) => (name?.trim() ? name : null)),
    // Portal sends the chosen newsletters as JSON text listing them by name. JSON that isn't such a
    // list, or an empty value, is no choice.
    newsletters: zod_1.z.preprocess((given) => given || undefined, (0, json_1.DbJson)(zod_1.z
        .array(zod_1.z.object({ name: zod_1.z.string().optional() }))
        .nullable()
        .catch(null), {
        message: "The checkout's newsletters are not JSON.",
    }).optional()),
    checkoutType: zod_1.z.string().optional().catch(undefined),
    // A client's `offer` is dropped, as the offer comes from the request's `offerId`.
    offer: zod_1.z.unknown().optional(),
});
function passedOn(metadata, schema) {
    return Object.fromEntries(Object.entries(metadata).filter(([key]) => !(key in schema.shape) && !(key in attribution_metadata_1.AttributionMetadata.shape)));
}
exports.SubscriptionCheckoutRequest = SubscriptionMetadata.transform(({ name, newsletters, checkoutType, urlHistory, ...rest }) => ({
    name,
    newsletters,
    upgrade: checkoutType === 'upgrade',
    urlHistory,
    passOn: passedOn(rest, SubscriptionMetadata),
}));
exports.DonationCheckoutRequest = GhostMetadata.transform(({ urlHistory, ...rest }) => ({
    urlHistory,
    passOn: passedOn(rest, GhostMetadata),
}));
function readCheckoutRequest(schema, metadata) {
    const read = schema.safeParse(metadata);
    if (!read.success) {
        throw new errors_1.default.BadRequestError({
            message: 'Bad Request.',
            context: `The checkout's metadata can't be read: ${zod_1.z.prettifyError(read.error)}`,
        });
    }
    return read.data;
}
async function startSubscriptionCheckout(pendingCheckouts, { request, signupContext, newsletters, offerId, attribution, }) {
    const checkout = models_1.PendingCheckout.parse({
        signupContext,
        upgrade: request.upgrade,
        name: request.name,
        newsletters: newsletters ?? null,
        offerId,
        attribution,
    });
    const id = await pendingCheckouts.create(checkout);
    return {
        metadata: { ...request.passOn, [models_1.PENDING_CHECKOUT_KEY]: id },
        // Ghost reads it back when it links a subscription it saw no checkout for.
        subscriptionMetadata: zod_1.z.encode(attribution_metadata_1.StripeAttribution, checkout.attribution),
    };
}
/**
 * A donation has no pending checkout: its session's metadata carries where the donor came from,
 * which the webhook reads back.
 */
function donationMetadataOf({ passOn }, attribution) {
    return { ...passOn, ...zod_1.z.encode(attribution_metadata_1.StripeAttribution, attribution_1.Attribution.parse(attribution)) };
}
