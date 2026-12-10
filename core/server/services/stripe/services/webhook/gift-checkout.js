"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.completeGiftPurchase = completeGiftPurchase;
const outcome_1 = require("../../webhook/outcome");
/**
 * Completes a gift purchase's Checkout session once Stripe has received the payment, by marking
 * the gift Ghost recorded when the buyer started the checkout as purchased. Records a
 * `stripe_checkout.complete` span.
 */
async function completeGiftPurchase(deps, { giftId, sessionId, paymentIntentId, customerId, buyerEmail }) {
    return (0, outcome_1.completingCheckout)(deps.tracking, async (attempt) => {
        attempt.completing('gift');
        await deps.giftService.completePurchase({
            giftId,
            buyerEmail,
            stripeCustomerId: customerId,
            stripeCheckoutSessionId: sessionId,
            stripePaymentIntentId: paymentIntentId,
        });
        return { result: 'handled' };
    });
}
