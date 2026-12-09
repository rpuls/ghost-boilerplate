"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.saveSubscriptionChange = saveSubscriptionChange;
const link_subscription_1 = require("./link-subscription");
/**
 * Handles a `customer.subscription.*` webhook event, which Stripe sends when a member's
 * subscription changes, by linking the subscription to the member whose Stripe customer it belongs
 * to, and removing their complimentary subscription once they're paid. The member repository saves
 * the subscription, fetching it from Stripe again. A subscription of a customer who isn't a member
 * is left alone.
 */
async function saveSubscriptionChange(deps, { subscriptionId, customerId, prices }) {
    const { memberRepository } = deps;
    const member = await memberRepository.get({ customer_id: customerId });
    if (!member) {
        return { result: 'handled' };
    }
    // The prices are counted on the event's own copy of the subscription, which Stripe sends
    // unchanged when it retries, so a retry can never succeed.
    if (prices !== 1) {
        return { result: 'refused', reason: 'unsupported_subscription', owner: 'site', retry: false };
    }
    await (0, link_subscription_1.linkOrConflict)(memberRepository, {
        id: member.id,
        subscription: { id: subscriptionId, customer: customerId },
    });
    const updatedMember = await memberRepository.get({ id: member.id });
    if (updatedMember?.get('status') === 'paid') {
        await memberRepository.removeComplimentarySubscription({ id: member.id });
    }
    return { result: 'handled' };
}
