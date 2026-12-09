"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PendingCheckout = exports.PENDING_CHECKOUT_LIFETIME = exports.PENDING_CHECKOUT_KEY = void 0;
const zod_1 = require("zod");
const schema_1 = __importDefault(require("../../../data/schema/schema"));
const attribution_1 = require("../../../lib/db-types/attribution");
const text_1 = require("../../../lib/db-types/text");
const member_signup_contexts_1 = require("../../../lib/member-signup-contexts");
exports.PENDING_CHECKOUT_KEY = 'ghost_checkout_id';
/**
 * How long Ghost keeps a pending checkout: the day a Checkout session can stay open, then the 30
 * days Stripe can still send, or be asked to resend, an event about it.
 */
exports.PENDING_CHECKOUT_LIFETIME = 31 * 24 * 60 * 60 * 1000;
/**
 * What a paid signup or upgrade's buyer gave when they started the checkout. `newsletters` is null
 * when the signup form offered no choice, so the member gets the site's default newsletters. The
 * name and attribution come from the buyer's browser with no length limit, so each is cut to the
 * column Ghost saves it in, which also bounds the payload.
 *
 * A record outlives a deploy by up to 31 days, so a field added here must be optional or have a
 * default. Otherwise every checkout started before the deploy can't be read, and its buyer becomes
 * a member on the site's defaults.
 */
exports.PendingCheckout = zod_1.z.object({
    signupContext: zod_1.z.enum(member_signup_contexts_1.SIGNUP_CONTEXTS),
    upgrade: zod_1.z.boolean(),
    name: (0, text_1.fitted)(schema_1.default.members.name.maxlength).nullable(),
    newsletters: zod_1.z.array(zod_1.z.object({ id: zod_1.z.string() })).nullable(),
    offerId: zod_1.z.string().nullable(),
    attribution: attribution_1.Attribution,
});
