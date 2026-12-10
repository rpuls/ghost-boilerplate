"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadSubscriptionDescription = loadSubscriptionDescription;
exports.describeSubscription = describeSubscription;
/**
 * Ghost's description of a Stripe subscription: what Ghost saves when it links the subscription to
 * a member, in Ghost's terms. It's read from Stripe once, as `StripeAPI.getSubscriptionToLink`,
 * while the shapes Stripe returns stay in `stripe-api-responses.ts`.
 */
const zod_1 = require("zod");
const attribution_metadata_1 = require("./attribution-metadata");
/**
 * Reads subscription `id` from Stripe, with the card it's paid with: the subscription's own default
 * payment method, or else its customer's, which the billing portal sets when a member updates their
 * card there.
 */
async function loadSubscriptionDescription(stripe, id) {
    const subscription = await stripe.getSubscription(id);
    const paymentMethodId = subscription.default_payment_method ||
        (await customerPaymentMethodId(stripe, subscription.customer));
    const card = paymentMethodId ? await stripe.getCardPaymentMethod(paymentMethodId) : null;
    return describeSubscription(subscription, card);
}
/** The default payment method of Stripe customer `customerId`, or null when they have none. */
async function customerPaymentMethodId(stripe, customerId) {
    const customer = await stripe.getCustomer(customerId);
    if (customer.deleted) {
        return null;
    }
    return customer.invoice_settings?.default_payment_method || null;
}
/** Describes `subscription`, paid with `card`, or with no card, in Ghost's terms. */
function describeSubscription(subscription, card) {
    const { metadata, discount } = subscription;
    // Ghost saves the subscription's first price, as the subscriptions Ghost creates have only one.
    const price = subscription.items.data[0].price;
    return {
        id: subscription.id,
        customerId: subscription.customer,
        status: subscription.status,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        currentPeriodEnd: subscription.current_period_end,
        startDate: subscription.start_date,
        canceledAt: subscription.canceled_at,
        trialStart: subscription.trial_start ?? null,
        trialEnd: subscription.trial_end ?? null,
        price: {
            id: price.id,
            productId: price.product,
            active: price.active,
            nickname: price.nickname ?? null,
            currency: price.currency,
            amount: price.unit_amount,
            type: price.type,
            interval: price.recurring.interval,
        },
        discount: discount
            ? {
                off: offOf(discount.coupon),
                forever: discount.coupon.duration === 'forever',
                start: discount.start,
                end: discount.end,
                stripeCoupon: discount.coupon,
            }
            : null,
        cancellationReason: cancellationReasonOf(subscription),
        migratedTo: metadata?.ghost_migrated_to || null,
        attribution: zod_1.z.decode(attribution_metadata_1.StripeAttribution, metadata ?? {}),
        cardLast4: card?.card?.last4 || null,
    };
}
function offOf(coupon) {
    return coupon.amount_off === null
        ? { type: 'percent', percent: coupon.percent_off }
        : { type: 'amount', amount: coupon.amount_off, currency: coupon.currency };
}
function cancellationReasonOf({ metadata, cancellation_details: details, }) {
    // Ghost writes the reason a member gives when they cancel in Portal into the metadata.
    if (metadata?.cancellation_reason) {
        return metadata.cancellation_reason;
    }
    if (details?.reason === 'payment_failed') {
        return 'Payment failed';
    }
    return null;
}
