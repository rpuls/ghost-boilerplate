"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isActiveStatus = isActiveStatus;
exports.isComplimentaryNickname = isComplimentaryNickname;
exports.getMRR = getMRR;
exports.subscriptionRow = subscriptionRow;
exports.tierFilter = tierFilter;
exports.tierPrice = tierPrice;
exports.couponOffer = couponOffer;
exports.givesAccess = givesAccess;
exports.isIncomplete = isIncomplete;
exports.isReplacedByMigration = isReplacedByMigration;
exports.hasActiveTrial = hasActiveTrial;
exports.memberStatusFrom = memberStatusFrom;
exports.startedPayingEvent = startedPayingEvent;
exports.changedPayingEvent = changedPayingEvent;
exports.firstLinkEventDate = firstLinkEventDate;
exports.cancellationDates = cancellationDates;
exports.startAttribution = startAttribution;
/** The statuses of a subscription that give its member access to its tier. */
const ACTIVE = new Set(['active', 'trialing', 'unpaid', 'past_due']);
/** Whether a subscription with Stripe's status `status` gives its member access to its tier. */
function isActiveStatus(status) {
    return ACTIVE.has(status);
}
/**
 * Whether a price nicknamed `nickname` is the complimentary price Ghost gives members a tier for
 * free with, which it names `Complimentary`, in any case.
 */
function isComplimentaryNickname(nickname) {
    return nickname?.toLowerCase() === 'complimentary';
}
/** The statuses of a subscription that brings in no revenue. */
const WITHOUT_REVENUE = new Set(['trialing', 'incomplete', 'incomplete_expired', 'canceled']);
/**
 * A subscription's monthly recurring revenue, in the smallest unit of its price's currency: 0
 * while it's trialing, not yet paid for, canceled or set to end with its current period. A
 * discount that lasts forever lowers it, while one that ends doesn't.
 *
 * Undefined when Ghost can't work it out, for a price without an amount, such as a tiered one.
 * Saved as undefined, a subscription keeps the MRR it has, and a new one gets the column's default
 * of 0.
 */
function getMRR({ interval, amount, status = null, canceled = false, discount = null, }) {
    if ((status !== null && WITHOUT_REVENUE.has(status)) || canceled) {
        return 0;
    }
    if (amount === null) {
        return undefined;
    }
    const charged = discount?.forever && discount.end === null ? less(amount, discount.off) : amount;
    switch (interval) {
        case 'year':
            return Math.floor(charged / 12);
        case 'month':
            return charged;
        case 'week':
            return charged * 4;
        case 'day':
            return charged * 30;
    }
}
/** `amount` with `off` taken off, never below 0. */
function less(amount, off) {
    switch (off.type) {
        case 'amount':
            return Math.max(0, amount - off.amount);
        case 'percent':
            return Math.round((amount * (100 - off.percent)) / 100);
    }
}
/**
 * The row Ghost saves in `members_stripe_customers_subscriptions` for a subscription, with the
 * offer the member took, or null.
 */
function subscriptionRow(description, offerId) {
    const { price, discount } = description;
    return {
        customer_id: description.customerId,
        subscription_id: description.id,
        status: description.status,
        cancel_at_period_end: description.cancelAtPeriodEnd,
        cancellation_reason: description.cancellationReason,
        current_period_end: description.currentPeriodEnd,
        start_date: description.startDate,
        default_payment_card_last4: description.cardLast4,
        stripe_price_id: price.id,
        plan_id: price.id,
        trial_start_at: description.trialStart,
        trial_end_at: description.trialEnd,
        // The column isn't nullable, so a price without a nickname is saved under its interval.
        plan_nickname: price.nickname || price.interval,
        plan_interval: price.interval,
        plan_amount: price.amount,
        plan_currency: price.currency,
        mrr: getMRR({
            interval: price.interval,
            amount: price.amount,
            status: description.status,
            canceled: description.cancelAtPeriodEnd,
            discount,
        }),
        offer_id: offerId,
        discount_start: discount?.start ?? null,
        discount_end: discount?.end ?? null,
    };
}
/** The tier the subscription is for, as Ghost finds it: by its price's Stripe product. */
function tierFilter({ price }) {
    return { stripe_product_id: price.productId };
}
/** The subscription's price, as Ghost saves it on the tier the subscription is for. */
function tierPrice({ price }) {
    return {
        stripe_price_id: price.id,
        stripe_product_id: price.productId,
        active: price.active,
        nickname: price.nickname,
        currency: price.currency,
        amount: price.amount,
        type: price.type,
        interval: price.interval,
    };
}
/**
 * The Stripe coupon of the subscription's discount, with how often the subscription bills, which
 * the offers code turns into the offer the member took. Null for a subscription without a
 * discount.
 */
function couponOffer({ discount, price }) {
    return discount ? { coupon: discount.stripeCoupon, cadence: price.interval } : null;
}
/** Whether the subscription gives its member access to its tier. */
function givesAccess({ status }) {
    return isActiveStatus(status);
}
/** Whether the subscription is waiting for its first payment, or gave up waiting for it. */
function isIncomplete({ status }) {
    return status === 'incomplete' || status === 'incomplete_expired';
}
/**
 * Whether a migration replaced the subscription with another and it's since been canceled, so
 * Ghost no longer keeps it.
 */
function isReplacedByMigration({ migratedTo, status }) {
    return migratedTo !== null && status === 'canceled';
}
/** Whether the subscription has a trial that hasn't ended yet. */
function hasActiveTrial({ trialEnd }) {
    return trialEnd !== null && trialEnd.getTime() > Date.now();
}
/**
 * The status the subscription gives its member while it's active: `comped` for a complimentary
 * price, otherwise `paid`. Null while it isn't active, as it then gives them no status.
 */
function memberStatusFrom(description) {
    if (!givesAccess(description)) {
        return null;
    }
    return isComplimentaryNickname(description.price.nickname) ? 'comped' : 'paid';
}
/**
 * What the paid subscription event Ghost records when a member starts paying through the
 * subscription takes from it: from no price to its price, in its price's currency.
 */
function startedPayingEvent({ price }) {
    return { from_plan: null, to_plan: price.id, currency: price.currency };
}
/**
 * What the paid subscription event Ghost records when a subscription it has saved changes takes
 * from the subscription: to its price, or to no price once it's canceled, in its price's currency.
 * The price it changed from is the one Ghost had saved.
 */
function changedPayingEvent({ status, price }) {
    return { to_plan: status === 'canceled' ? null : price.id, currency: price.currency };
}
/**
 * The date of the events Ghost records when it links the subscription for the first time, such as
 * its member starting to pay through it: when the subscription started, which can be before Ghost
 * links it, as for a subscription a members import brings in.
 */
function firstLinkEventDate({ startDate }) {
    return { created_at: startDate };
}
/**
 * When the subscription was canceled and when its member's access ends, for the staff email about
 * the cancellation: when it was canceled, if it `endedNow`, or else when its current period ends.
 */
function cancellationDates({ canceledAt, currentPeriodEnd }, endedNow) {
    // Stripe always sets `canceled_at` on a canceled subscription.
    const at = canceledAt ?? new Date();
    return { canceledAt: at, expiryAt: endedNow ? at : currentPeriodEnd };
}
/**
 * Where a member came from, for the start of their subscription: each part `given` by the link,
 * such as by the checkout that started the subscription, or else the part Ghost wrote into the
 * subscription's metadata.
 */
function startAttribution(given, { attribution }) {
    return {
        id: given?.id ?? attribution.id,
        url: given?.url ?? attribution.url,
        type: given?.type ?? attribution.type,
        referrerSource: given?.referrerSource ?? attribution.referrerSource,
        referrerMedium: given?.referrerMedium ?? attribution.referrerMedium,
        referrerUrl: given?.referrerUrl ?? attribution.referrerUrl,
        utmSource: given?.utmSource ?? attribution.utmSource,
        utmMedium: given?.utmMedium ?? attribution.utmMedium,
        utmCampaign: given?.utmCampaign ?? attribution.utmCampaign,
        utmTerm: given?.utmTerm ?? attribution.utmTerm,
        utmContent: given?.utmContent ?? attribution.utmContent,
    };
}
