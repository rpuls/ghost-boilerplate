"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DonationPaymentEvent = void 0;
class DonationPaymentEvent {
    timestamp;
    name;
    email;
    memberId;
    amount;
    currency;
    stripeCheckoutSessionId;
    donationMessage;
    attribution;
    constructor(data, timestamp) {
        this.timestamp = timestamp;
        this.name = data.name;
        this.email = data.email;
        this.memberId = data.memberId;
        this.amount = data.amount;
        this.currency = data.currency;
        this.stripeCheckoutSessionId = data.stripeCheckoutSessionId;
        this.donationMessage = data.donationMessage;
        this.attribution = data.attribution;
    }
    static create(data, timestamp) {
        return new DonationPaymentEvent(data, timestamp ?? new Date());
    }
}
exports.DonationPaymentEvent = DonationPaymentEvent;
