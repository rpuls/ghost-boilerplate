"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.readEnvelope = readEnvelope;
exports.toWebhookEvent = toWebhookEvent;
const errors_1 = __importDefault(require("@tryghost/errors"));
const zod_1 = require("zod");
const json_1 = require("../../../lib/db-types/json");
const member_signup_contexts_1 = require("../../../lib/member-signup-contexts");
const gift_service_1 = require("../../gifts/gift-service");
const attribution_metadata_1 = require("../attribution-metadata");
const codecs_1 = require("../codecs");
const models_1 = require("../pending-checkouts/models");
const completed_session_1 = require("./completed-session");
const failures_1 = require("../failures");
/** The fields Ghost reads from every Stripe event: its id, type and API version. */
const Envelope = zod_1.z
    .object({
    id: zod_1.z.string(),
    type: zod_1.z.string(),
    api_version: zod_1.z.string(),
    created: zod_1.z.number(),
})
    .loose();
/** An event with its object, which every event type Ghost handles has. */
const WithObject = zod_1.z
    .object({ data: zod_1.z.object({ object: zod_1.z.record(zod_1.z.string(), zod_1.z.unknown()) }).loose() })
    .loose();
/**
 * Reads what Stripe sent for an event of `type` with `schema`. An event Ghost can't read fails
 * here, naming its type and the fields that didn't match, as Ghost's failure: Stripe sends every
 * field Ghost reads, so Ghost's expectation of the event is what's wrong. A schema's transforms
 * mustn't throw, as the failure would then escape this classification.
 */
function readPayload(schema, received, type) {
    const read = schema.safeParse(received);
    if (!read.success) {
        throw new errors_1.default.InternalServerError({
            message: "Stripe sent an event Ghost can't read",
            code: failures_1.FAILURE_CODES.unreadableEvent,
            context: `${type}: ${zod_1.z.prettifyError(read.error)}`,
            err: read.error,
        });
    }
    return read.data;
}
/**
 * A change to a subscription, from a `customer.subscription.*` event: which subscription, its
 * customer, and how many prices it has, as Ghost supports subscriptions with one price only.
 * Ghost fetches the subscription again to save it, so nothing else is read here.
 */
const SubscriptionPayload = zod_1.z
    .object({
    id: zod_1.z.string(),
    customer: zod_1.z.string(),
    items: zod_1.z.object({ data: zod_1.z.array(zod_1.z.object({}).loose()) }).loose(),
})
    .loose()
    .transform(({ id, customer, items }) => ({
    subscriptionId: id,
    customerId: customer,
    prices: items.data.length,
}));
/**
 * A paid invoice: the subscription it's for, or null for a one-off payment such as a donation or a
 * gift, what was paid, and whether it renews the subscription, which Stripe bills as
 * `subscription_cycle`, as opposed to its first invoice or one for a change to it. Stripe sends
 * `invoice.payment_succeeded` only once an invoice is paid.
 */
const InvoicePayload = zod_1.z
    .object({
    subscription: zod_1.z.string().nullable(),
    amount_paid: zod_1.z.number(),
    currency: zod_1.z.string(),
    billing_reason: zod_1.z.string().nullable(),
})
    .loose()
    .transform(({ subscription, amount_paid: amountPaid, currency, billing_reason: billingReason }) => ({
    subscriptionId: subscription,
    amountPaid,
    currency,
    renewal: billingReason === 'subscription_cycle',
}));
/**
 * A refunded charge: the payment intent it was paid through, which identifies a gift, or null for
 * a charge made without one.
 */
const RefundPayload = zod_1.z
    .object({ payment_intent: zod_1.z.string().nullable() })
    .loose()
    .transform(({ payment_intent: paymentIntentId }) => ({ paymentIntentId }));
/** Whether a charge's whole amount has been refunded, which Stripe marks as `refunded`. */
const ChargeRefundedPayload = zod_1.z.object({ refunded: zod_1.z.boolean() }).loose();
/**
 * The webhook event for a `charge.refunded` event. Stripe sends one for each refund of a charge,
 * partial or full, so a charge that is only partly refunded is ignored: Ghost acts on a refund
 * once the charge's whole amount is refunded.
 */
function refundEvent(charge) {
    const { refunded } = readPayload(ChargeRefundedPayload, charge, 'charge.refunded');
    if (!refunded) {
        return ignored('partial_refund');
    }
    return { kind: 'refund', ...readPayload(RefundPayload, charge, 'charge.refunded') };
}
/**
 * The webhook event for a subscription event of `type`. An update to the subscription of a
 * customer on the site's ignore list is ignored. Its other events aren't, so Ghost still ends the
 * subscription when Stripe deletes it.
 */
function subscriptionEvent(type) {
    return (object, { listedCustomers }) => {
        const subscription = readPayload(SubscriptionPayload, object, type);
        if (type === 'customer.subscription.updated' && listedCustomers.has(subscription.customerId)) {
            return { kind: 'ignored', reason: 'listed_customer', customerId: subscription.customerId };
        }
        return { kind: 'subscription', ...subscription };
    };
}
const isTrue = (value) => value === true || value === 'true';
/**
 * What decides which site a Checkout session is for, and which kind of checkout it is: its mode,
 * whether it's paid, and the markers Ghost puts in the metadata of the sessions it creates.
 *
 * - `metadata.ghost_site_uuid` is the uuid of the site that created the session. Several Ghost
 *   sites can share one Stripe account, and Stripe sends each event on it to every site, so a
 *   site handles only the sessions it created and those that record no site: sessions created
 *   before Ghost recorded it, and Payment Link sales. Only sessions record it, never
 *   subscriptions, because a site imported onto another install gets a new uuid and a
 *   subscription outlives that. Sites that share a uuid, such as a staging copy of production's
 *   database, can't be told apart.
 * - A gift is marked by `ghost_gift_id`, or by `ghost_gift` on a session from before Ghost
 *   recorded gifts ahead of their checkout, and a donation by `ghost_donation`. A session that has
 *   a `ghost_donation` key and a gift marker is marked as both, whatever the key's value.
 */
const CheckoutSession = zod_1.z
    .object({
    mode: zod_1.z.string().nullish(),
    payment_status: zod_1.z.string().nullish(),
    metadata: zod_1.z.object({ ghost_site_uuid: zod_1.z.string().optional() }).loose().nullish(),
})
    .loose()
    .transform(({ mode, payment_status: paymentStatus, metadata }) => {
    const markers = metadata ?? {};
    const gift = Object.hasOwn(markers, 'ghost_gift_id') || isTrue(markers.ghost_gift);
    return {
        createdBy: markers.ghost_site_uuid,
        mode,
        paid: paymentStatus === 'paid',
        gift,
        donation: isTrue(markers.ghost_donation),
        conflicting: gift && Object.hasOwn(markers, 'ghost_donation'),
    };
});
/**
 * A completed card update: the setup intent that holds the member's new card. Ghost fetches the
 * setup intent for the card and the member's Stripe customer.
 */
const CardUpdateCheckoutPayload = zod_1.z
    .object({ setup_intent: zod_1.z.string() })
    .loose()
    .transform(({ setup_intent: setupIntentId }) => ({ setupIntentId }));
/**
 * A paid gift purchase: the gift Ghost recorded when the buyer started the checkout, the session
 * and payment that bought it, and the buyer's Stripe customer and email when Stripe has them. The
 * gift service checks them against the gift it holds, and takes them as they're read here: every
 * id is a non-empty string, and the buyer's email is read as the gift service stores it (see
 * `StripeBuyerEmail`). A session marked only with `ghost_gift`, as Ghost 6.27 to 6.58 marked gifts
 * before recording them ahead of their checkout, has no gift id and can't be completed. It fails
 * here, reported and retried, so the site can see the payment and settle the gift by hand,
 * instead of it being ignored as if it weren't a gift. A session expires within a day, so only a
 * delayed payment, such as a bank debit, settling after a site upgrades from those versions
 * reaches this.
 */
const GiftCheckoutPayload = zod_1.z
    .object({
    id: zod_1.z.string().min(1),
    payment_intent: zod_1.z.string().min(1),
    customer: zod_1.z.string().min(1).nullable(),
    customer_details: zod_1.z.object({ email: gift_service_1.StripeBuyerEmail }).loose().nullish(),
    metadata: zod_1.z.object({ ghost_gift_id: zod_1.z.string().min(1) }).loose(),
})
    .loose()
    .transform(({ id, payment_intent: paymentIntentId, customer, customer_details: buyer, metadata }) => ({
    giftId: metadata.ghost_gift_id,
    sessionId: id,
    paymentIntentId,
    customerId: customer,
    buyerEmail: buyer?.email ?? null,
}));
/** `text`, or null when it's missing or only whitespace. */
function nonBlank(text) {
    return text?.trim() ? text : null;
}
/** The key of the custom field Ghost adds to a donation's checkout for the donor's message. */
const DONATION_MESSAGE = 'donation_message';
/**
 * A paid donation: the session that paid it, what was paid, the donor's Stripe customer when they
 * have one, the name and email they gave Stripe, the message they left, and where they came from.
 * The name is shortened to fit what Ghost stores, and an email or message the donor left empty is
 * none. A custom field has `text` only when it's a text field, as Ghost's message field is.
 */
const DonationCheckoutPayload = zod_1.z
    .object({
    id: zod_1.z.string().min(1),
    amount_total: zod_1.z.number(),
    currency: zod_1.z.string(),
    customer: zod_1.z.string().nullable(),
    customer_details: zod_1.z
        .object({ name: codecs_1.StripeName.nullish(), email: zod_1.z.string().nullish() })
        .loose()
        .nullish(),
    custom_fields: zod_1.z
        .array(zod_1.z
        .object({
        key: zod_1.z.string(),
        text: zod_1.z.object({ value: zod_1.z.string().nullish() }).loose().nullish(),
    })
        .loose())
        .optional(),
    metadata: attribution_metadata_1.AttributionMetadata,
})
    .loose()
    .transform(({ id, amount_total: amount, currency, customer, customer_details: donor, custom_fields: fields, metadata, }) => ({
    sessionId: id,
    amount,
    currency,
    customerId: customer,
    donor: { name: donor?.name ?? null, email: nonBlank(donor?.email) },
    message: fields?.find(({ key }) => key === DONATION_MESSAGE)?.text?.value || null,
    attribution: zod_1.z.decode(attribution_metadata_1.StripeAttribution, metadata),
}));
const SignupMetadata = attribution_metadata_1.AttributionMetadata.extend({
    [models_1.PENDING_CHECKOUT_KEY]: zod_1.z.string().optional(),
    checkoutType: zod_1.z.string().optional(),
    ghostSignupContext: zod_1.z.enum(member_signup_contexts_1.SIGNUP_CONTEXTS).optional().catch(undefined),
    name: codecs_1.StripeName.optional(),
    newsletters: (0, json_1.DbJson)(models_1.PendingCheckout.shape.newsletters).optional().catch(undefined),
    offer: zod_1.z.string().optional(),
}).transform((metadata) => metadata[models_1.PENDING_CHECKOUT_KEY]
    ? { checkoutId: metadata[models_1.PENDING_CHECKOUT_KEY] }
    : {
        read: metadata.ghostSignupContext ? 'metadata' : 'none',
        signup: {
            upgrade: metadata.checkoutType === 'upgrade',
            signupContext: metadata.ghostSignupContext ?? null,
            // An empty name leaves room for the cardholder's.
            name: metadata.name || null,
            newsletters: metadata.newsletters ?? null,
            offerId: metadata.offer ?? null,
            attribution: zod_1.z.decode(attribution_metadata_1.StripeAttribution, metadata),
        },
    });
/**
 * A paid signup or upgrade. Ghost fetches the customer, with its subscriptions, to make the buyer a
 * member, and reads what the checkout collected only when it saves it.
 */
const SubscriptionCheckoutPayload = completed_session_1.CompletedSession.extend({
    id: zod_1.z.string(),
    created: zod_1.z.number(),
    customer: zod_1.z.string(),
    subscription: zod_1.z.string().nullable(),
    metadata: zod_1.z.preprocess((metadata) => metadata ?? {}, SignupMetadata),
}).transform(({ id, created, customer, subscription, metadata: signup, ...rest }) => {
    const collected = rest;
    return {
        sessionId: id,
        customerId: customer,
        subscriptionId: subscription,
        createdAt: created,
        signup,
        collected,
    };
});
const ignored = (reason) => ({
    kind: 'ignored',
    reason,
});
/**
 * The webhook event for a Checkout session event, to the site whose uuid is `siteUuid`. Every
 * event for a session another site created is ignored. A completed session in `setup` mode saves
 * a member's new card, and one in `subscription` mode is a paid signup or upgrade. A session in
 * `payment` mode is a gift or a donation, by its markers. A gift or donation paid with a method
 * that settles later, such as a bank debit, completes on `checkout.session.async_payment_succeeded`,
 * so only a paid one is completed, whichever event carries it.
 * Each kind carries the input its command takes, read from the session.
 */
function checkoutEvent(type, received, siteUuid) {
    if (type === 'checkout.session.async_payment_failed') {
        return ignored('payment_failed');
    }
    const { createdBy, mode, paid, gift, donation, conflicting } = readPayload(CheckoutSession, received, type);
    if (createdBy && createdBy !== siteUuid) {
        return ignored('another_site');
    }
    if (type === 'checkout.session.async_payment_succeeded') {
        if (mode !== 'payment') {
            return ignored('not_a_payment_checkout');
        }
    }
    else {
        if (mode === 'setup') {
            return {
                kind: 'card_update_checkout',
                ...readPayload(CardUpdateCheckoutPayload, received, type),
            };
        }
        if (mode === 'subscription') {
            return {
                kind: 'subscription_checkout',
                ...readPayload(SubscriptionCheckoutPayload, received, type),
            };
        }
    }
    if (mode !== 'payment' || !(gift || donation)) {
        return ignored('not_a_ghost_checkout');
    }
    if (conflicting) {
        return ignored('conflicting_checkout_markers');
    }
    if (!paid) {
        return ignored(gift ? 'gift_not_paid' : 'donation_not_paid');
    }
    if (gift) {
        return { kind: 'gift_checkout', ...readPayload(GiftCheckoutPayload, received, type) };
    }
    return { kind: 'donation_checkout', ...readPayload(DonationCheckoutPayload, received, type) };
}
/**
 * Builds the webhook event for each Stripe event type Ghost handles, from its `data.object`, for
 * the site that receives it.
 */
const KINDS = new Map([
    [
        'checkout.session.completed',
        (session, { siteUuid }) => checkoutEvent('checkout.session.completed', session, siteUuid),
    ],
    [
        'checkout.session.async_payment_succeeded',
        (session, { siteUuid }) => checkoutEvent('checkout.session.async_payment_succeeded', session, siteUuid),
    ],
    [
        'checkout.session.async_payment_failed',
        (session, { siteUuid }) => checkoutEvent('checkout.session.async_payment_failed', session, siteUuid),
    ],
    ['customer.subscription.created', subscriptionEvent('customer.subscription.created')],
    ['customer.subscription.updated', subscriptionEvent('customer.subscription.updated')],
    ['customer.subscription.deleted', subscriptionEvent('customer.subscription.deleted')],
    [
        'invoice.payment_succeeded',
        (invoice) => ({
            kind: 'invoice',
            ...readPayload(InvoicePayload, invoice, 'invoice.payment_succeeded'),
        }),
    ],
    ['charge.refunded', refundEvent],
]);
/** Reads the envelope of a Stripe event whose signature Ghost has verified. */
function readEnvelope(verified) {
    return readPayload(Envelope, verified, 'envelope');
}
/**
 * Returns the webhook event for a verified Stripe event of `type`, for the site that receives it.
 * An event of a type Ghost handles that Ghost can't read fails as `unreadable_stripe_event`.
 */
function toWebhookEvent(type, verified, site) {
    const build = KINDS.get(type);
    return build
        ? build(readPayload(WithObject, verified, type).data.object, site)
        : ignored('unhandled_type');
}
