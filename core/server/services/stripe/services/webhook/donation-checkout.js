"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordDonation = recordDonation;
const logging_1 = __importDefault(require("@tryghost/logging"));
const db_errors_1 = require("../../../../lib/db-errors");
const donation_payment_event_1 = require("../../../donations/donation-payment-event");
const outcome_1 = require("../../webhook/outcome");
const DONATIONS_TABLE = 'donation_payment_events';
const SESSION_COLUMN = 'stripe_checkout_session_id';
/**
 * Completes a donation's Checkout session by recording the donation under the name and email of
 * the member whose Stripe customer paid it, or else those the donor gave Stripe, and telling the
 * site's staff about it. A session already recorded, as when Stripe sends its event again, is
 * left as it is, so one payment is one donation. Records a `stripe_checkout.complete` span.
 */
async function recordDonation(deps, { sessionId, amount, currency, customerId, donor, message, attribution }) {
    return (0, outcome_1.completingCheckout)(deps.tracking, async (attempt) => {
        attempt.completing('donation');
        if (await deps.donationRepository.existsByCheckoutSessionId(sessionId)) {
            return { result: 'handled' };
        }
        const member = customerId ? await deps.memberRepository.get({ customer_id: customerId }) : null;
        const email = member?.get('email') ?? donor.email;
        // A donation is recorded under an email address. A member always has one, and Stripe
        // collects one on every payment checkout, so this refuses only a checkout sent without it.
        // The donor's email comes from the event, which Stripe sends unchanged when it retries, so
        // Stripe is asked to retry only when the donor's Stripe customer could still become a
        // member's, whose email Ghost would then use.
        if (email === null) {
            return {
                result: 'refused',
                reason: 'unusable_customer',
                owner: 'site',
                retry: customerId !== null,
            };
        }
        const donation = donation_payment_event_1.DonationPaymentEvent.create({
            name: member?.get('name') ?? donor.name,
            email,
            memberId: member?.id ?? null,
            amount,
            currency,
            stripeCheckoutSessionId: sessionId,
            donationMessage: message,
            attribution,
        });
        // Read before saving, so a staff service that isn't ready fails the webhook with nothing saved.
        const staffServiceEmails = deps.staffServiceEmails;
        try {
            await deps.donationRepository.save(donation);
        }
        catch (err) {
            // Deliveries of one session that overlap can both pass the check above. The one that saves
            // second finds the session's unique index taken by the other, which tells the site's staff.
            if ((0, db_errors_1.uniqueViolationColumn)(err, DONATIONS_TABLE) === SESSION_COLUMN) {
                return { result: 'handled' };
            }
            throw err;
        }
        // The donation is recorded, so a retry would stop at the check above and never send the email:
        // failing the webhook here would only report a failure Stripe can't put right.
        try {
            await staffServiceEmails.notifyDonationReceived({ donationPaymentEvent: donation });
        }
        catch (err) {
            logging_1.default.error({
                event: { name: 'stripe_checkout.donation_notification_failed' },
                err,
                session_id: sessionId,
            }, "Recorded a donation without telling the site's staff, as the email failed");
        }
        return { result: 'handled' };
    });
}
