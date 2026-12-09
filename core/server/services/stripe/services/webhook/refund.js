"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordRefund = recordRefund;
const logging_1 = __importDefault(require("@tryghost/logging"));
/**
 * Handles a `charge.refunded` webhook event, which Stripe sends when a charge is refunded, by
 * marking the gift bought with the refunded payment as refunded. Gifts are the only purchases Ghost
 * acts on a refund of, so a charge without a payment intent, or one that isn't for a gift, such as
 * a subscription renewal or a donation, is left alone.
 */
async function recordRefund(deps, { paymentIntentId }) {
    if (!paymentIntentId) {
        logging_1.default.info('charge.refunded: no payment_intent on charge, skipping');
        return { result: 'handled' };
    }
    const refunded = await deps.giftService.handlePaymentRefund({ paymentIntentId });
    if (!refunded) {
        logging_1.default.info(`charge.refunded: no gift found for payment_intent ${paymentIntentId}, skipping`);
    }
    return { result: 'handled' };
}
