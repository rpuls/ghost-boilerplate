"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.webhookCommands = webhookCommands;
const card_update_checkout_1 = require("../services/webhook/card-update-checkout");
const donation_checkout_1 = require("../services/webhook/donation-checkout");
const gift_checkout_1 = require("../services/webhook/gift-checkout");
const invoice_1 = require("../services/webhook/invoice");
const refund_1 = require("../services/webhook/refund");
const subscription_1 = require("../services/webhook/subscription");
const subscription_checkout_1 = require("../services/webhook/subscription-checkout");
/**
 * The webhook's command for each kind of event Ghost acts on, given its dependencies. Each command
 * reads its dependencies only as it handles an event, never while the table is built, as the
 * Stripe service's getters resolve only once their services have started.
 */
function webhookCommands(deps) {
    return {
        subscription_checkout: (input) => (0, subscription_checkout_1.completeSubscriptionCheckout)(deps.subscription_checkout, input),
        card_update_checkout: (input) => (0, card_update_checkout_1.updateCard)(deps.card_update_checkout, input),
        gift_checkout: (input) => (0, gift_checkout_1.completeGiftPurchase)(deps.gift_checkout, input),
        donation_checkout: (input) => (0, donation_checkout_1.recordDonation)(deps.donation_checkout, input),
        subscription: (input) => (0, subscription_1.saveSubscriptionChange)(deps.subscription, input),
        invoice: (input) => (0, invoice_1.recordInvoicePayment)(deps.invoice, input),
        refund: (input) => (0, refund_1.recordRefund)(deps.refund, input),
    };
}
