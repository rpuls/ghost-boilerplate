"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.answeringStripeRefusals = answeringStripeRefusals;
exports.completingCheckout = completingCheckout;
const stripe_refusals_1 = require("../stripe-refusals");
/**
 * The webhook's refusal for each of Stripe's refusals that Ghost recognises. It's the same for
 * every command: what Ghost asks Stripe for while it handles an event doesn't change who can put
 * the refusal right, or whether a retry could succeed.
 *
 * - `access_revoked`: Stripe is asked to send the event again, as it can succeed once the
 *   publisher connects Ghost to their Stripe account again.
 */
const REFUSAL_OF = {
    access_revoked: {
        result: 'refused',
        reason: 'stripe_access_revoked',
        owner: 'site',
        retry: true,
    },
    customer_currency_mismatch: 'unexpected',
    payment_methods_unavailable: 'unexpected',
    live_charges_disabled: 'unexpected',
    email_invalid: 'unexpected',
};
/**
 * Runs `handle`, the work of a webhook command, and returns the webhook's refusal when Stripe
 * refuses a request Ghost makes while it runs (see `REFUSAL_OF`). Any other error is rethrown, as
 * Ghost didn't expect it. The webhook controller runs every command through this, and every
 * checkout completes through it too (see `completingCheckout`).
 */
async function answeringStripeRefusals(handle) {
    try {
        return await handle();
    }
    catch (err) {
        const refusal = (0, stripe_refusals_1.stripeRefusalOf)(err, REFUSAL_OF);
        if (refusal === undefined) {
            throw err;
        }
        return refusal;
    }
}
/**
 * Completes a checkout within its `stripe_checkout.complete` span (see
 * `StripeTracking.checkoutCompletion`), answering Stripe's refusals inside the span, so the span
 * records a refusal as the webhook's does.
 */
function completingCheckout(tracking, complete) {
    return tracking.checkoutCompletion((attempt) => answeringStripeRefusals(() => complete(attempt)));
}
