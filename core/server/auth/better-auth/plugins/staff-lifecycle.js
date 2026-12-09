"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ghostStaffLifecycle = exports.STAFF_LIFECYCLE_ERROR_CODES = exports.staffStatus = void 0;
exports.admitStaffUser = admitStaffUser;
const context_1 = require("@better-auth/core/context");
const error_1 = require("@better-auth/core/error");
const error_codes_1 = require("@better-auth/core/utils/error-codes");
const api_1 = require("better-auth/api");
const cookies_1 = require("better-auth/cookies");
const zod_1 = require("zod");
const routes_1 = require("../routes");
const app_clients_1 = require("./app-clients");
const staff_status_1 = require("../../../../shared/staff-status");
/**
 * A user row's `status`, which Better Auth's internal adapter returns but
 * doesn't type. Unknown or missing reads as not active.
 */
const staffStatus = (user) => typeof user === 'object' && user !== null && 'status' in user ? user.status : undefined;
exports.staffStatus = staffStatus;
/**
 * Only shown once the user is known: after a matching password, or on a path
 * that already proved who they are. An unknown email and a wrong password
 * both stay Better Auth's `INVALID_EMAIL_OR_PASSWORD`, so sign-in can't
 * enumerate staff (plan §5.3).
 */
exports.STAFF_LIFECYCLE_ERROR_CODES = (0, error_codes_1.defineErrorCodes)({
    PASSWORD_RESET_REQUIRED: 'For security, you need to create a new password. An email has been sent to you with instructions!',
    ACCOUNT_SUSPENDED: 'Your account was suspended.',
});
const ERRORS = exports.STAFF_LIFECYCLE_ERROR_CODES;
// Sign-in methods that prove control of the account without its password, so
// they unlock a locked user as a password reset does
const PASSWORDLESS_SIGN_IN = [routes_1.ROUTES.magicLinkVerify, routes_1.ROUTES.passkeyVerifyAuthentication];
const isPasswordlessSignIn = (path) => !!path && (PASSWORDLESS_SIGN_IN.includes(path) || path.startsWith(routes_1.SSO_PREFIX));
const refusal = (status) => status === 'locked'
    ? error_1.APIError.from('UNAUTHORIZED', ERRORS.PASSWORD_RESET_REQUIRED)
    : error_1.APIError.from('FORBIDDEN', ERRORS.ACCOUNT_SUSPENDED);
// Matches the status read earlier, so a lock or suspension committed since stands
const setStatus = (adapter, userId, from, to) => adapter.updateMany({
    model: 'user',
    where: [
        { field: 'id', value: userId },
        { field: 'status', operator: 'in', value: [...from] },
    ],
    update: { status: to },
});
/**
 * Throws unless the user may sign in. A passwordless sign-in unlocks a
 * `locked` user; `inactive` is always refused.
 */
async function admitStaffUser(adapter, user, { passwordless }) {
    const status = (0, exports.staffStatus)(user);
    if ((0, staff_status_1.isActiveStaffStatus)(status)) {
        return;
    }
    if (status === 'locked' && passwordless) {
        // No match means the user was suspended since the read
        if (await setStatus(adapter, user.id, ['locked'], 'active')) {
            return;
        }
        throw refusal('inactive');
    }
    throw refusal(status);
}
/** Ghost's staff status rules on top of Better Auth core (plan §3.3). */
const ghostStaffLifecycle = (options) => {
    let authContext;
    return {
        id: 'ghost-staff-lifecycle',
        $ERROR_CODES: exports.STAFF_LIFECYCLE_ERROR_CODES,
        init(ctx) {
            authContext = ctx;
            return {
                options: {
                    emailAndPassword: {
                        // Required by the type; the instance's own options take precedence
                        enabled: true,
                        // As legacy doReset; a user suspended since keeps their status
                        async onPasswordReset({ user }) {
                            await setStatus(await (0, context_1.getCurrentAdapter)(authContext.adapter), user.id, ['locked'], 'active');
                        },
                    },
                    databaseHooks: {
                        session: {
                            create: {
                                // Every path that creates a session, including server-only ones
                                async before(session, endpoint) {
                                    const adapter = await (0, context_1.getCurrentAdapter)(authContext.adapter);
                                    const user = await adapter.findOne({
                                        model: 'user',
                                        where: [{ field: 'id', value: session.userId }],
                                    });
                                    if (!user) {
                                        throw error_1.APIError.from('NOT_FOUND', error_1.BASE_ERROR_CODES.USER_NOT_FOUND);
                                    }
                                    await admitStaffUser(adapter, user, {
                                        passwordless: isPasswordlessSignIn(endpoint?.path),
                                    });
                                },
                                // Bookkeeping only: the session exists by now, so a failure is logged, not thrown
                                async after(session) {
                                    if (!session) {
                                        return;
                                    }
                                    try {
                                        const adapter = await (0, context_1.getCurrentAdapter)(authContext.adapter);
                                        await adapter.update({
                                            model: 'user',
                                            where: [{ field: 'id', value: session.userId }],
                                            update: { last_seen: new Date() },
                                        });
                                        await setStatus(adapter, session.userId, staff_status_1.WARN_STAFF_STATUSES, 'active');
                                    }
                                    catch (err) {
                                        authContext.logger.error('Updating the user after sign-in failed', err);
                                    }
                                },
                            },
                        },
                    },
                },
            };
        },
        hooks: {
            before: [
                {
                    // Legacy doReset refuses a suspended user before changing the password
                    matcher: (ctx) => ctx.path === routes_1.ROUTES.resetPassword,
                    handler: (0, api_1.createAuthMiddleware)(async (ctx) => {
                        const token = ctx.body?.token || ctx.query?.token;
                        if (typeof token !== 'string') {
                            return;
                        }
                        const verification = await ctx.context.internalAdapter.findVerificationValue(`reset-password:${token}`);
                        if (!verification || verification.expiresAt < new Date()) {
                            return;
                        }
                        const user = await ctx.context.internalAdapter.findUserById(verification.value);
                        if ((0, exports.staffStatus)(user) === 'inactive') {
                            throw refusal('inactive');
                        }
                    }),
                },
            ],
            // After the endpoint, so its CSRF check and validation have run
            after: [
                {
                    matcher: (ctx) => ctx.path === routes_1.ROUTES.signInEmail,
                    handler: (0, api_1.createAuthMiddleware)(async (ctx) => {
                        const returned = ctx.context.returned;
                        if (!(0, api_1.isAPIError)(returned)) {
                            return;
                        }
                        const code = returned.body?.code;
                        if (code !== ERRORS.PASSWORD_RESET_REQUIRED.code &&
                            code !== error_1.BASE_ERROR_CODES.INVALID_EMAIL_OR_PASSWORD.code) {
                            return;
                        }
                        // A locked user's password was replaced, so as in legacy sign-in
                        // any attempt emails a reset link. The response stays as it is, and
                        // the email isn't awaited, so neither reveals the status
                        const found = await ctx.context.internalAdapter.findUserByEmail(ctx.body.email);
                        if (found && (0, exports.staffStatus)(found.user) === 'locked') {
                            options
                                .sendPasswordResetEmail(found.user.email)
                                .catch((err) => ctx.context.logger.error('Password reset email failed', err));
                        }
                    }),
                },
            ],
        },
        endpoints: {
            /** A verified session with its cookie, for flows that already proved the user (plan §5.1) */
            createVerifiedSession: api_1.createAuthEndpoint.serverOnly({
                method: 'POST',
                body: zod_1.z.object({
                    userId: zod_1.z.string(),
                    origin: zod_1.z.string(),
                    // The API controllers' request, which Better Auth doesn't see
                    ipAddress: zod_1.z.string().optional(),
                    userAgent: zod_1.z.string().optional(),
                }),
            }, async (ctx) => {
                const { userId, origin, ipAddress, userAgent } = ctx.body;
                const user = await ctx.context.internalAdapter.findUserById(userId);
                if (!user) {
                    throw error_1.APIError.from('NOT_FOUND', error_1.BASE_ERROR_CODES.USER_NOT_FOUND);
                }
                // Hooks join the transaction; overrideAll keeps `verified` from its default
                const session = await (0, context_1.runWithTransaction)(ctx.context.adapter, () => ctx.context.internalAdapter.createSession(userId, false, { verified: true, origin, ipAddress, userAgent }, true));
                await (0, cookies_1.setSessionCookie)(ctx, { session, user });
                return ctx.json({ session, user });
            }),
            /**
             * Every security event that signs a user out comes through here or `revokeAllSessions`
             * (native `/change-password` through the instance's own hook). Both also delete the app
             * tokens, which don't rely on cascading with the session: either may be stored apart.
             */
            revokeUserSessions: api_1.createAuthEndpoint.serverOnly({ method: 'POST', body: zod_1.z.object({ userId: zod_1.z.string() }) }, async (ctx) => {
                await ctx.context.internalAdapter.deleteUserSessions(ctx.body.userId);
                await (0, app_clients_1.deleteAppTokens)(ctx.context, { userId: ctx.body.userId });
                return ctx.json({ status: true });
            }),
            revokeAllSessions: api_1.createAuthEndpoint.serverOnly({ method: 'POST' }, async (ctx) => {
                const adapter = await (0, context_1.getCurrentAdapter)(ctx.context.adapter);
                const count = await adapter.deleteMany({ model: 'session', where: [] });
                await (0, app_clients_1.deleteAppTokens)(ctx.context, { all: true });
                return ctx.json({ count });
            }),
        },
    };
};
exports.ghostStaffLifecycle = ghostStaffLifecycle;
