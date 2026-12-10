"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DonationBookshelfRepository = void 0;
const attribution_1 = require("../../lib/db-types/attribution");
class DonationBookshelfRepository {
    #Model;
    constructor({ DonationPaymentEventModel, }) {
        this.#Model = DonationPaymentEventModel;
    }
    async existsByCheckoutSessionId(checkoutSessionId) {
        const existing = await this.#Model.findOne({ stripe_checkout_session_id: checkoutSessionId }, { require: false });
        return !!existing;
    }
    async save(event) {
        await this.#Model.add({
            name: event.name,
            email: event.email,
            member_id: event.memberId,
            amount: event.amount,
            currency: event.currency,
            stripe_checkout_session_id: event.stripeCheckoutSessionId,
            donation_message: event.donationMessage,
            ...attribution_1.AttributionColumns.parse(event.attribution),
        });
    }
}
exports.DonationBookshelfRepository = DonationBookshelfRepository;
