"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.STATE_TTL_MS = void 0;
exports.createStripeConnectState = createStripeConnectState;
exports.default = getStripeConnectState;
const errors_1 = __importDefault(require("@tryghost/errors"));
const better_auth_1 = require("../../../composition/better-auth");
// Covers Stripe account onboarding and pasting the token back into Admin
exports.STATE_TTL_MS = 60 * 60 * 1000;
const identifierFor = (userId) => `stripe-connect:${userId}`;
function requireUserId(userId) {
    if (!userId) {
        throw new errors_1.default.NoPermissionError({ message: 'Stripe Connect requires a staff user.' });
    }
    return userId;
}
/**
 * Stripe Connect's OAuth state under `better-auth`, which has no
 * `req.session`: one `verifications` row per staff user, kept until a save
 * succeeds so a failed save can be retried, as on the legacy session.
 */
function createStripeConnectState(deps) {
    return {
        /** Replaces any earlier state for the user */
        async set(userId, state) {
            const identifier = identifierFor(requireUserId(userId));
            const { internalAdapter } = await deps.getContext();
            await internalAdapter.deleteVerificationByIdentifier(identifier);
            await internalAdapter.createVerificationValue({
                identifier,
                value: state,
                expiresAt: new Date(Date.now() + exports.STATE_TTL_MS),
            });
        },
        /** `null` when there is none or it has expired */
        async get(userId) {
            const identifier = identifierFor(requireUserId(userId));
            const { internalAdapter } = await deps.getContext();
            const row = await internalAdapter.findVerificationValue(identifier);
            return row && new Date(row.expiresAt) > new Date() ? row.value : null;
        },
        /**
         * Called once the token is saved, so the state works once. Deletes only
         * the row holding this state: a connection started meanwhile keeps its own.
         */
        async clear(userId, state) {
            const identifier = identifierFor(requireUserId(userId));
            const { adapter } = await deps.getContext();
            await adapter.deleteMany({
                model: 'verification',
                where: [
                    { field: 'identifier', value: identifier },
                    { field: 'value', value: state },
                ],
            });
        },
    };
}
let stripeConnectState;
/** Better Auth loads only under its engine, so callers check it first */
function getStripeConnectState() {
    if (!stripeConnectState) {
        stripeConnectState = createStripeConnectState({
            getContext: () => (0, better_auth_1.getBetterAuth)().$context,
        });
    }
    return stripeConnectState;
}
