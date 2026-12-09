"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WebhookController = void 0;
const errors_1 = __importDefault(require("@tryghost/errors"));
const logging_1 = __importDefault(require("@tryghost/logging"));
const zod_1 = require("zod");
const first_error_1 = require("../../lib/first-error");
const failures_1 = require("./failures");
const outcome_1 = require("./webhook/outcome");
const webhook_event_1 = require("./webhook/webhook-event");
/**
 * Runs the command for the event's kind, and answers Stripe refusing a request the command makes
 * the same way for every command (see `answeringStripeRefusals`).
 */
function run(commands, event) {
    return (0, outcome_1.answeringStripeRefusals)(() => commands[event.kind](event));
}
const WithStatus = zod_1.z.object({ statusCode: zod_1.z.number() });
/** The error Stripe's client throws when a signature doesn't verify, as `type` names its class. */
const SignatureVerificationError = zod_1.z.object({
    type: zod_1.z.literal('StripeSignatureVerificationError'),
});
/** The error the webhook manager throws when the site has no webhook secret to verify with. */
const WebhookSecretMissing = zod_1.z.object({ code: zod_1.z.literal(failures_1.FAILURE_CODES.webhookSecretMissing) });
/**
 * The HTTP status the webhook responds with to a refusal when it asks Stripe to send the event
 * again. Any status other than 2xx makes Stripe retry, and Stripe shows the status to the
 * publisher in their webhook's list of deliveries, so it describes the refusal.
 */
const RETRY_STATUS = {
    webhook_secret_missing: 401,
    signature_mismatch: 401,
    stripe_access_revoked: 401,
    no_member_for_customer: 404,
    unusable_customer: 422,
};
/**
 * The HTTP status for what the webhook did with a request: 200 for an event it handled or
 * ignored, and for a refusal a retry can't get past, so Stripe stops sending it. A refusal that a
 * later attempt could get past responds with an error status, which makes Stripe retry it (see
 * `RETRY_STATUS`).
 */
function statusOf(outcome) {
    return outcome.result === 'refused' && outcome.retry ? RETRY_STATUS[outcome.reason] : 200;
}
/** The HTTP status for a failed event. Any status other than 2xx makes Stripe retry the event. */
function statusOfFailure(err) {
    const parsed = WithStatus.safeParse(err);
    return (parsed.success && parsed.data.statusCode) || 500;
}
/**
 * Logs a refusal, with the event it refused once Ghost has read it. A refusal fails no span and
 * logs no exception, so this line is where a site without Ghost(Pro)'s metrics can see one.
 */
function logRefusal(refusal, envelope) {
    logging_1.default.warn({
        event: { name: 'stripe.webhook.refused' },
        refusal: { reason: refusal.reason, retry: refusal.retry },
        ...(envelope ? { stripe_event_type: envelope.type, stripe_event_id: envelope.id } : {}),
    }, 'Refused a Stripe webhook');
}
/**
 * Ghost's Stripe webhook. It verifies that each request came from Stripe, parses the event into a
 * webhook event kind, runs the command for that kind, and responds to Stripe with the status for
 * the outcome the command reports (see `statusOf`). When an error Ghost didn't expect stops it,
 * the webhook reports the error to Sentry and responds with the error's status, which makes
 * Stripe retry the event later. The `stripe.webhook` span records each step (see
 * `StripeTracking.webhook`).
 */
class WebhookController {
    #deps;
    #commands;
    #listedCustomers = new Set();
    constructor(deps) {
        this.#deps = deps;
        this.#commands = {
            ...deps.commands,
            ignored: async ({ reason }) => ({ result: 'ignored', reason }),
        };
    }
    /**
     * @param config.webhookCustomerIgnoreList Stripe customers whose subscription updates Ghost
     *   ignores, set by an operator.
     */
    configure({ webhookCustomerIgnoreList = [] }) {
        this.#listedCustomers = new Set(webhookCustomerIgnoreList.filter(Boolean));
    }
    async handle(req, res) {
        const signature = req.headers['stripe-signature'];
        if (!req.body || typeof signature !== 'string' || !signature) {
            res.writeHead(400);
            res.end();
            return;
        }
        try {
            const outcome = await this.#deps.tracking.webhook(async (attempt) => {
                const verification = await this.#verify(req.body, signature);
                if ('refused' in verification) {
                    logRefusal(verification.refused);
                    return verification.refused;
                }
                const { verified } = verification;
                const envelope = (0, webhook_event_1.readEnvelope)(verified);
                attempt.receiving(envelope);
                // Before the event is parsed into its kind, so a mismatch is still logged when it's the
                // reason the event doesn't parse.
                this.#checkApiVersion(envelope, attempt);
                const event = (0, webhook_event_1.toWebhookEvent)(envelope.type, verified, {
                    siteUuid: this.#deps.siteUuid(),
                    listedCustomers: this.#listedCustomers,
                });
                attempt.matching(event.kind);
                logging_1.default.info({
                    event: { name: 'stripe.webhook.received' },
                    stripe_event_type: envelope.type,
                    stripe_event_id: envelope.id,
                }, 'Handling a Stripe webhook');
                if (event.kind === 'ignored' && event.reason === 'listed_customer') {
                    logging_1.default.info({
                        event: { name: 'stripe.webhook.ignored' },
                        stripe_event_type: envelope.type,
                        customer_id: event.customerId,
                    }, 'Ignored a Stripe webhook for a customer on stripeWebhookCustomerIgnoreList');
                }
                const handled = await run(this.#commands, event);
                if (handled.result === 'refused') {
                    logRefusal(handled, envelope);
                }
                return handled;
            });
            res.writeHead(statusOf(outcome));
            res.end();
        }
        catch (thrown) {
            // The span has already recorded the failure and logged the error. The webhook reports its
            // refusals as outcomes, so only an error Ghost didn't expect gets here, and every one is
            // passed to Sentry. It's passed on and answered as the error Ghost reads from what was
            // thrown (see `firstError`).
            const err = (0, first_error_1.firstError)(thrown);
            this.#deps.sentry.captureException(err, { tags: (0, failures_1.classifyFailure)(err) });
            res.writeHead(statusOfFailure(err));
            res.end();
        }
    }
    /**
     * Returns the event in `body` once its signature verifies with the site's webhook secret, or
     * the webhook's refusal of a request it can't verify because of the site's setup. Stripe is
     * asked to send the event again, as it can succeed once the site's secret is put right.
     */
    async #verify(body, signature) {
        try {
            return { verified: await this.#deps.webhookManager.parseWebhook(body, signature) };
        }
        catch (err) {
            const refused = (reason) => ({
                refused: { result: 'refused', reason, owner: 'site', retry: true },
            });
            if (WebhookSecretMissing.safeParse(err).success) {
                return refused('webhook_secret_missing');
            }
            if (SignatureVerificationError.safeParse(err).success) {
                return refused('signature_mismatch');
            }
            // Anything else that stops the check, such as Ghost clearing its Stripe client while
            // disconnecting, is Ghost's.
            throw new errors_1.default.UnauthorizedError({
                ...(err instanceof Error ? { err } : {}),
                message: "Ghost couldn't check the webhook's signature.",
            });
        }
    }
    /**
     * Stripe formats each event for the API version of the endpoint it was sent to. A different
     * version means the event didn't come through the endpoint Ghost registered, so fields may not be
     * where Ghost expects them.
     */
    #checkApiVersion(envelope, attempt) {
        if (envelope.api_version !== this.#deps.apiVersion) {
            attempt.atUnexpectedApiVersion(envelope.api_version);
            logging_1.default.error({
                event: { name: 'stripe.webhook.api_version_mismatch' },
                stripe_event_type: envelope.type,
                api_version: envelope.api_version,
                expected_api_version: this.#deps.apiVersion,
            }, 'Stripe sent a webhook rendered at a different API version than Ghost expects');
        }
    }
}
exports.WebhookController = WebhookController;
