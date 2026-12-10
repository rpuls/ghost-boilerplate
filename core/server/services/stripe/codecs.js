"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExpandableId = exports.StripeTimestamp = exports.StripeName = void 0;
/**
 * Codecs for single fields of Stripe objects, shared by every place Stripe's data enters Ghost:
 * the webhook's event readers and the Stripe client's response schemas.
 */
const zod_1 = require("zod");
const schema_1 = __importDefault(require("../../data/schema/schema"));
const text_1 = require("../../lib/db-types/text");
/**
 * The longest name Ghost stores for a person from Stripe: the shortest of the name columns those
 * names are saved to, which are the member's, their Stripe customer's and a donation's.
 */
const NAME_LENGTH = Math.min(schema_1.default.members.name.maxlength, schema_1.default.members_stripe_customers.name.maxlength, schema_1.default.donation_payment_events.name.maxlength);
/**
 * A name from Stripe, cut to the length Ghost stores. Stripe accepts longer names than Ghost, and
 * nobody in Ghost can shorten one: the buyer has already paid when the webhook arrives, and staff
 * linking a Stripe customer to a member didn't write its name. Refusing the name would fail the
 * webhook on every retry, or the link. That includes the name a buyer typed into the site's signup
 * form when a Checkout session's metadata carries it. Names entered in Admin or through the Admin
 * API are still refused when they're too long.
 */
exports.StripeName = (0, text_1.fitted)(NAME_LENGTH);
/** A time Stripe sends as a timestamp in seconds, read as a date. */
exports.StripeTimestamp = zod_1.z.number().transform((seconds) => new Date(seconds * 1000));
/**
 * A reference from one Stripe object to another, such as a subscription's customer: the other
 * object's id, or the object itself when the request expanded it. Ghost reads only the id.
 */
exports.ExpandableId = zod_1.z
    .union([zod_1.z.string(), zod_1.z.object({ id: zod_1.z.string() }).loose()])
    .transform((reference) => (typeof reference === 'string' ? reference : reference.id));
