"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ghostSso = void 0;
const context_1 = require("@better-auth/core/context");
const error_1 = require("@better-auth/core/error");
const api_1 = require("better-auth/api");
const cookies_1 = require("better-auth/cookies");
const zod_1 = require("zod");
const staff_lifecycle_1 = require("./staff-lifecycle");
/**
 * Sessions for the `@tryghost/adapter-base-sso` contract, which Ghost(Pro)
 * support access implements (plan §3.3). The adapter resolves the user;
 * team SSO is `@better-auth/sso`.
 */
const ghostSso = () => ({
    id: 'ghost-sso',
    endpoints: {
        /** A verified session for a user the SSO adapter resolved; SSO sign-in is passwordless */
        createSsoSession: api_1.createAuthEndpoint.serverOnly({
            method: 'POST',
            body: zod_1.z.object({
                userId: zod_1.z.string(),
                origin: zod_1.z.string(),
            }),
        }, async (ctx) => {
            const { userId, origin } = ctx.body;
            const session = await (0, context_1.runWithTransaction)(ctx.context.adapter, async () => {
                const adapter = await (0, context_1.getCurrentAdapter)(ctx.context.adapter);
                const found = await adapter.findOne({
                    model: 'user',
                    where: [{ field: 'id', value: userId }],
                });
                if (!found) {
                    throw error_1.APIError.from('NOT_FOUND', error_1.BASE_ERROR_CODES.USER_NOT_FOUND);
                }
                await (0, staff_lifecycle_1.admitStaffUser)(adapter, found, { passwordless: true });
                // overrideAll keeps `verified` from its default
                return ctx.context.internalAdapter.createSession(userId, false, { verified: true, origin }, true);
            });
            const user = await ctx.context.internalAdapter.findUserById(userId);
            if (!user) {
                throw error_1.APIError.from('NOT_FOUND', error_1.BASE_ERROR_CODES.USER_NOT_FOUND);
            }
            await (0, cookies_1.setSessionCookie)(ctx, { session, user });
            return ctx.json({ session, user });
        }),
    },
});
exports.ghostSso = ghostSso;
