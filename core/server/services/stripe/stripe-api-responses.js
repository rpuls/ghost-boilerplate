"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StripeProduct = exports.StripePaymentMethod = exports.StripeSetupIntent = exports.SubscriptionReference = exports.StripeSubscription = exports.StripeCustomer = exports.StripeRefusal = exports.UNREADABLE_RESPONSE = void 0;
exports.removeEmailAddresses = removeEmailAddresses;
exports.readResponse = readResponse;
/**
 * Schemas for what `StripeAPI` returns, the response-side counterpart of
 * `checkout-session-params.ts`. Each declares only the fields Ghost reads from the response, as
 * loose objects, so every other field passes through as Stripe sent it. A field is optional only
 * where Stripe may leave it out or where Ghost already copes without it.
 */
const errors_1 = __importDefault(require("@tryghost/errors"));
const zod_1 = require("zod");
const attribution_metadata_1 = require("./attribution-metadata");
const codecs_1 = require("./codecs");
/**
 * The code on the error `readResponse` throws, which `classifyFailure` counts as Ghost's failure
 * (see `failures.ts`).
 */
exports.UNREADABLE_RESPONSE = 'STRIPE_RESPONSE_UNREADABLE';
/**
 * The error Stripe's client throws when Stripe refuses a request as invalid. Stripe sets a `code`
 * on some refusals, such as `email_invalid` for an email address it doesn't accept, and names the
 * parameter it refused, in `param`, on others.
 */
exports.StripeRefusal = zod_1.z.object({
    type: zod_1.z.literal('StripeInvalidRequestError'),
    code: zod_1.z.string().nullish(),
    param: zod_1.z.string().nullish(),
    message: zod_1.z.string().nullish(),
});
const EMAIL_ADDRESS = /\S+@\S+/g;
function removeEmailAddresses(err) {
    if (!(err instanceof Error)) {
        return;
    }
    const original = err.message;
    const message = original.replace(EMAIL_ADDRESS, '[redacted]');
    if (message === original) {
        return;
    }
    err.message = message;
    err.stack = err.stack?.replace(original, () => message);
    if ('raw' in err && typeof err.raw === 'object' && err.raw !== null) {
        Object.assign(err.raw, { message });
    }
}
/**
 * Reads Stripe's response about `object`, such as `subscription sub_123`, with `schema`. A
 * response Ghost can't read, such as one missing a field Ghost relies on, fails here, naming the
 * object and the fields that didn't match, rather than wherever a field is first used.
 */
function readResponse(schema, response, object) {
    const read = schema.safeParse(response);
    if (!read.success) {
        throw new errors_1.default.InternalServerError({
            message: "Stripe returned an object Ghost can't read",
            code: exports.UNREADABLE_RESPONSE,
            context: `${object}: ${zod_1.z.prettifyError(read.error)}`,
            err: read.error,
        });
    }
    return read.data;
}
/**
 * The wallet a card was used through, as Stripe names it, such as `apple_pay` or `google_pay`.
 * Read as Stripe sends it, so a wallet Stripe adds reads as its own name.
 */
const StripeWallet = zod_1.z.string().brand();
/**
 * A payment method a request expanded: the cardholder's name, and the wallet the card was used
 * through, such as Apple Pay.
 */
const ExpandedPaymentMethod = zod_1.z
    .object({
    billing_details: zod_1.z.object({ name: codecs_1.StripeName.nullish() }).loose(),
    card: zod_1.z
        .object({ wallet: zod_1.z.object({ type: StripeWallet }).loose().nullish() })
        .loose()
        .nullish(),
})
    .loose();
/** A subscription in a customer's list of subscriptions. */
const CustomerSubscription = zod_1.z
    .object({
    id: zod_1.z.string(),
    customer: codecs_1.ExpandableId,
    default_payment_method: zod_1.z.union([zod_1.z.string(), ExpandedPaymentMethod]).nullish(),
})
    .loose();
/**
 * A Stripe customer as `StripeAPI.getCustomer` returns it, with its subscriptions expanded. Names,
 * its own and each cardholder's, are shortened to fit what Ghost stores. A deleted customer has
 * only its id.
 */
exports.StripeCustomer = zod_1.z.discriminatedUnion('deleted', [
    zod_1.z.object({ id: zod_1.z.string(), deleted: zod_1.z.literal(true) }).loose(),
    zod_1.z
        .object({
        id: zod_1.z.string(),
        deleted: zod_1.z.undefined().optional(),
        email: zod_1.z.string().nullish(),
        name: codecs_1.StripeName.nullish(),
        invoice_settings: zod_1.z
            .object({ default_payment_method: codecs_1.ExpandableId.nullish() })
            .loose()
            .nullish(),
        subscriptions: zod_1.z.object({ data: zod_1.z.array(CustomerSubscription) }).loose(),
    })
        .loose(),
]);
/** How often a recurring price bills. */
const PriceInterval = zod_1.z.enum(['day', 'week', 'month', 'year']);
/**
 * A subscription's price, which Ghost saves on the member's subscription and on the tier it
 * belongs to. Stripe allows only recurring prices on a subscription, so it always recurs, and says
 * how often.
 */
const StripePrice = zod_1.z
    .object({
    id: zod_1.z.string(),
    product: codecs_1.ExpandableId,
    active: zod_1.z.boolean(),
    nickname: zod_1.z.string().nullish(),
    currency: zod_1.z.string(),
    // Stripe leaves it empty for a tiered price or one where the buyer picks the amount.
    unit_amount: zod_1.z.number().nullable(),
    type: zod_1.z.literal('recurring'),
    recurring: zod_1.z.object({ interval: PriceInterval }).loose(),
})
    .loose();
/** What every coupon has: its id, and how long the discount it gives lasts. */
const CouponTerms = {
    id: zod_1.z.string(),
    duration: zod_1.z.string(),
    duration_in_months: zod_1.z.number().nullable(),
};
/**
 * A coupon, which Ghost turns into an offer: a percentage off, or an amount off in a currency.
 * Stripe always sends both `percent_off` and `amount_off`, with the one the coupon doesn't give as
 * null, so a coupon that gives both or neither isn't one Ghost can read.
 */
const StripeCoupon = zod_1.z.union([
    zod_1.z
        .object({
        ...CouponTerms,
        percent_off: zod_1.z.number(),
        amount_off: zod_1.z.null(),
        currency: zod_1.z.string().nullable(),
    })
        .loose(),
    zod_1.z
        .object({ ...CouponTerms, percent_off: zod_1.z.null(), amount_off: zod_1.z.number(), currency: zod_1.z.string() })
        .loose(),
]);
/** A subscription's discount: its coupon, and when the discount started and ends. */
const StripeDiscount = zod_1.z
    .object({
    coupon: StripeCoupon,
    start: codecs_1.StripeTimestamp,
    // Null when Stripe sets no end: for a coupon that lasts forever, and for a coupon applied once
    // to an existing subscription. Whether it lasts forever comes from the coupon's `duration`.
    end: codecs_1.StripeTimestamp.nullable(),
})
    .loose();
/**
 * The metadata Ghost writes into a subscription: where the member came from, written when their
 * checkout starts, the reason they gave when they canceled in Portal, and the subscription a
 * migration replaced it with.
 */
const SubscriptionMetadata = attribution_metadata_1.AttributionMetadata.extend({
    cancellation_reason: zod_1.z.string().optional(),
    ghost_migrated_to: zod_1.z.string().optional(),
});
/**
 * A Stripe subscription, as `StripeAPI` returns it without expanding anything, with its times as
 * dates. Its `plan` is present only when it has a single price.
 */
exports.StripeSubscription = zod_1.z
    .object({
    id: zod_1.z.string(),
    customer: codecs_1.ExpandableId,
    // Read as any string rather than as the statuses Stripe has now, as Stripe has added statuses
    // over time, and a status Ghost doesn't know shouldn't make the subscription unreadable.
    status: zod_1.z.string(),
    cancel_at_period_end: zod_1.z.boolean(),
    current_period_end: codecs_1.StripeTimestamp,
    start_date: codecs_1.StripeTimestamp,
    // Null until the subscription is canceled, or set to end with its current period.
    canceled_at: codecs_1.StripeTimestamp.nullable(),
    trial_start: codecs_1.StripeTimestamp.nullish(),
    trial_end: codecs_1.StripeTimestamp.nullish(),
    default_payment_method: codecs_1.ExpandableId.nullish(),
    // Every subscription has at least one price.
    items: zod_1.z
        .object({ data: zod_1.z.array(zod_1.z.object({ id: zod_1.z.string(), price: StripePrice }).loose()).min(1) })
        .loose(),
    plan: zod_1.z.object({ product: codecs_1.ExpandableId }).loose().nullish(),
    discount: StripeDiscount.nullish(),
    metadata: SubscriptionMetadata.nullish(),
    cancellation_details: zod_1.z.object({ reason: zod_1.z.string().nullish() }).loose().nullish(),
})
    .loose();
/**
 * A subscription as Stripe returns it after Ghost creates, changes or cancels it. Ghost reads only
 * which subscription it is, its customer and its status: to save the change, Ghost fetches the
 * subscription again (see `MemberRepository.linkSubscription`). Stripe always sends these fields,
 * so a write Stripe has made is never refused over the rest of its response.
 */
exports.SubscriptionReference = zod_1.z
    .object({ id: zod_1.z.string(), customer: codecs_1.ExpandableId, status: zod_1.z.string() })
    .loose();
/**
 * A setup intent from a checkout that saves a member's new card: the card, and the Stripe customer
 * Ghost created the checkout for. Setup intents from older Ghost versions also name the
 * subscription to put the card on. Both are Ghost's own metadata, which a setup intent Ghost
 * didn't create doesn't have.
 */
exports.StripeSetupIntent = zod_1.z
    .object({
    payment_method: codecs_1.ExpandableId,
    metadata: zod_1.z
        .object({ customer_id: zod_1.z.string().optional(), subscription_id: zod_1.z.string().optional() })
        .loose(),
})
    .loose();
/** A payment method, whose card's last four digits Ghost saves on the member's subscription. */
exports.StripePaymentMethod = zod_1.z
    .object({
    type: zod_1.z.string(),
    card: zod_1.z.object({ last4: zod_1.z.string() }).loose().nullish(),
})
    .loose();
/** A product Ghost created for a tier. */
exports.StripeProduct = zod_1.z.object({ id: zod_1.z.string() }).loose();
