"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stripeRefusalOf = stripeRefusalOf;
const zod_1 = require("zod");
const first_error_1 = require("../../lib/first-error");
const stripe_api_responses_1 = require("./stripe-api-responses");
/**
 * Each of Stripe's refusals that Ghost handles as a value, with the error Stripe's client throws
 * for it. Each is a reason Stripe gives for turning a request down that Ghost can't put right
 * itself:
 *
 * - `access_revoked`: Stripe no longer accepts the key Ghost holds for the publisher's Stripe
 *   account, as when the publisher disconnected Ghost in Stripe or the key expired. Stripe's
 *   client names an error's class in `type`, and throws an authentication error when Stripe no
 *   longer accepts the key, and a permission error when the key has lost its access to the
 *   account.
 */
const RECOGNISED = [
    {
        kind: 'access_revoked',
        error: zod_1.z.object({ type: zod_1.z.enum(['StripeAuthenticationError', 'StripePermissionError']) }),
    },
    {
        kind: 'customer_currency_mismatch',
        error: stripe_api_responses_1.StripeRefusal.extend({
            message: zod_1.z
                .string()
                .regex(/^The currency of the selected prices \(\w+\) does not match the customer currency\b/),
        }),
    },
    {
        kind: 'payment_methods_unavailable',
        error: stripe_api_responses_1.StripeRefusal.extend({
            message: zod_1.z.string().regex(/^No valid payment method types for this Checkout Session\b/),
        }),
    },
    {
        kind: 'live_charges_disabled',
        error: stripe_api_responses_1.StripeRefusal.extend({
            message: zod_1.z.string().regex(/^Your account cannot currently make live charges\b/),
        }),
    },
    { kind: 'email_invalid', error: stripe_api_responses_1.StripeRefusal.extend({ code: zod_1.z.literal('email_invalid') }) },
];
/**
 * The flow's refusal in `refusals` for the one of Stripe's refusals the error Ghost reads from what
 * was thrown is (see `firstError`), or undefined for any other error, such as Stripe being
 * unavailable, which stays an error.
 */
function stripeRefusalOf(thrown, refusals) {
    const err = (0, first_error_1.firstError)(thrown);
    const kind = RECOGNISED.find(({ error }) => error.safeParse(err).success)?.kind;
    const refusal = kind === undefined ? 'unexpected' : refusals[kind];
    return refusal === 'unexpected' ? undefined : refusal;
}
