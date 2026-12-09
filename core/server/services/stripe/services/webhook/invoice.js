"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordInvoicePayment = recordInvoicePayment;
/**
 * Handles an `invoice.payment_succeeded` webhook event, which Stripe sends when a customer's
 * payment succeeds, by recording the payment for a subscription's invoice on the activity of the
 * member whose Stripe customer paid it. A $0 invoice, such as the start of a trial, records no
 * payment. A one-off invoice, such as a donation's, is recorded by its checkout instead, which
 * carries the donation's message.
 */
async function recordInvoicePayment(deps, { subscriptionId, amountPaid, currency, renewal }) {
    if (!subscriptionId) {
        return { result: 'handled' };
    }
    const { api, memberRepository, eventRepository, productRepository } = deps;
    const subscription = await api.getSubscription(subscriptionId);
    const member = await memberRepository.get({ customer_id: subscription.customer });
    if (member) {
        if (amountPaid !== 0) {
            await eventRepository.registerPayment({
                member_id: member.id,
                currency,
                amount: amountPaid,
            });
        }
        return { result: 'handled' };
    }
    // A subscription with more than one price wasn't created by Ghost.
    if (!subscription.plan) {
        return { result: 'handled' };
    }
    // A subscription to another product isn't one of the site's tiers.
    const product = await productRepository.get({ stripe_product_id: subscription.plan.product });
    if (!product) {
        return { result: 'handled' };
    }
    // Ghost records the payment against a member, and no member has this customer. An invoice
    // can arrive before the checkout that makes the buyer a member, so Stripe is asked to send it
    // again, unless it's a renewal's: a subscription is renewed only long after its checkout.
    return {
        result: 'refused',
        reason: 'no_member_for_customer',
        owner: 'site',
        retry: !renewal,
    };
}
