"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ghostDeviceVerification = exports.allowsUnverifiedSession = exports.DEVICE_VERIFICATION_ERROR_CODES = exports.DEVICE_TRUST_COOKIE = void 0;
exports.verifyCode = verifyCode;
exports.verifiesNewSession = verifiesNewSession;
exports.recordUnverifiedSession = recordUnverifiedSession;
const node_crypto_1 = __importDefault(require("node:crypto"));
const context_1 = require("@better-auth/core/context");
const error_1 = require("@better-auth/core/error");
const api_1 = require("better-auth/api");
const cookies_1 = require("better-auth/cookies");
const zod_1 = require("zod");
const routes_1 = require("../routes");
const request_cookies_1 = require("../request-cookies");
const CODE_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const IDENTIFIER_PREFIX = 'device-verification:';
/** `advanced.cookies` key of the device-trust cookie, named `ghost-admin-device` by createAuth */
exports.DEVICE_TRUST_COOKIE = 'device_trust';
// Ghost's legacy codes, which defineErrorCodes can't hold (they start with a digit)
exports.DEVICE_VERIFICATION_ERROR_CODES = {
    TOKEN_REQUIRED: { code: '2FA_TOKEN_REQUIRED', message: 'User must verify session to login.' },
    NEW_DEVICE_DETECTED: {
        code: '2FA_NEW_DEVICE_DETECTED',
        message: 'User must verify session to login.',
    },
    INVALID_CODE: { code: 'INVALID_CODE', message: 'Invalid verification code.' },
    TOO_MANY_ATTEMPTS: {
        code: 'TOO_MANY_ATTEMPTS',
        message: 'Too many verification attempts. Please request a new code.',
    },
    TOO_MANY_EMAILS: {
        code: 'TOO_MANY_VERIFICATION_EMAILS',
        message: 'Too many verification emails requested, try again later.',
    },
    EMAIL_FAILED: {
        code: 'EMAIL_FAILED',
        message: 'Failed to send email. Please check your site configuration and try again.',
    },
};
const ERRORS = exports.DEVICE_VERIFICATION_ERROR_CODES;
/** Paths an unverified session can still use; ghostSessionGate makes it anonymous elsewhere */
const allowsUnverifiedSession = (path) => !!path && (path.startsWith(routes_1.DEVICE_VERIFICATION_PREFIX) || path === routes_1.ROUTES.signOut);
exports.allowsUnverifiedSession = allowsUnverifiedSession;
// Sign-in methods that are a stronger factor than an email code
const PASSWORDLESS_SIGN_IN = [routes_1.ROUTES.magicLinkVerify, routes_1.ROUTES.passkeyVerifyAuthentication];
const isPasswordlessSignIn = (path) => !!path && (PASSWORDLESS_SIGN_IN.includes(path) || path.startsWith(routes_1.SSO_PREFIX));
// What the gate saw of the request's unverified session, for sign-in to use
const previousSession = (0, context_1.defineRequestState)(() => null);
const hmac = (secret, value) => node_crypto_1.default.createHmac('sha256', secret).update(value).digest('base64url');
const safeEqual = (a, b) => {
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    return left.length === right.length && node_crypto_1.default.timingSafeEqual(left, right);
};
const identifierFor = (sessionId) => `${IDENTIFIER_PREFIX}${sessionId}`;
const hashCode = (secret, sessionId, code) => hmac(secret, `${identifierFor(sessionId)}:${code}`);
// `<userId>.<expiry, epoch seconds>.<signature>`; the expiry is signed so a saved cookie can't outlive it
const trustValue = (secret, userId, expiresAt) => `${userId}.${expiresAt}.${hmac(secret, `ghost-admin-device:${userId}:${expiresAt}`)}`;
function isTrustValue(ctx, userId, value) {
    const expiresAt = Number(value.split('.')[1]);
    if (!Number.isSafeInteger(expiresAt) || expiresAt * 1000 <= Date.now()) {
        return false;
    }
    return safeEqual(value, trustValue(ctx.context.secret, userId, expiresAt));
}
// Checks every copy: a sibling host can set the same name on a parent domain
function hasDeviceTrust(ctx, userId) {
    const { name } = ctx.context.createAuthCookie(exports.DEVICE_TRUST_COOKIE);
    const copies = (0, request_cookies_1.cookiePairs)(ctx.headers?.get('cookie')).filter((p) => p.name === name);
    const valid = copies.filter((p) => isTrustValue(ctx, userId, (0, request_cookies_1.decodeCookieValue)(p.value)));
    if (copies.length > 1) {
        ctx.context.logger.warn(`Request sent ${copies.length} device-trust cookies (${(0, request_cookies_1.duplicateOutcome)(valid.length)})`);
    }
    return valid.length > 0;
}
/**
 * Checks a code against the session's stored one. Every attempt counts before
 * the comparison, guarded by `attempts < 5`, so concurrent wrong codes can't
 * pass the limit; a match consumes the code. An exhausted code stays, refusing
 * every try, until a new code replaces it or it expires, as legacy caps a
 * challenge until it is resent.
 */
async function verifyCode(ctx, sessionId, code) {
    const adapter = await (0, context_1.getCurrentAdapter)(ctx.context.adapter);
    const byIdentifier = [{ field: 'identifier', value: identifierFor(sessionId) }];
    const row = await adapter.findOne({
        model: 'verification',
        where: byIdentifier,
    });
    if (!row) {
        return 'invalid';
    }
    const byId = [{ field: 'id', value: row.id }];
    if (new Date(row.expiresAt).getTime() <= Date.now()) {
        await adapter.delete({ model: 'verification', where: byId });
        return 'invalid';
    }
    const counted = await adapter.incrementOne({
        model: 'verification',
        where: [...byId, { field: 'attempts', operator: 'lt', value: MAX_ATTEMPTS }],
        increment: { attempts: 1 },
    });
    if (!counted) {
        // Gone rather than capped when an overlapping request consumed it meanwhile
        const capped = await adapter.findOne({ model: 'verification', where: byId });
        return capped ? 'exhausted' : 'invalid';
    }
    if (!safeEqual(hashCode(ctx.context.secret, sessionId, code), row.value)) {
        return 'invalid';
    }
    const consumed = await adapter.consumeOne({ model: 'verification', where: byId });
    return consumed ? 'verified' : 'invalid';
}
/**
 * Whether a new session starts verified (plan §3.3). createAuth's
 * `session.create.before` hook calls it once its own rules haven't verified
 * the session. A valid inline code is checked last, since it consumes the code.
 */
async function verifiesNewSession(session, ctx, { isEmailMfaRequired }) {
    if (isPasswordlessSignIn(ctx.path)) {
        return true;
    }
    const adapter = await (0, context_1.getCurrentAdapter)(ctx.context.adapter);
    const user = await adapter.findOne({
        model: 'user',
        where: [{ field: 'id', value: session.userId }],
    });
    // First login, even with require_email_mfa on, as legacy sign-in does
    if (user && !user.last_seen) {
        return true;
    }
    if (!isEmailMfaRequired() && hasDeviceTrust(ctx, session.userId)) {
        return true;
    }
    const previous = await previousSession.get();
    if (previous?.code && previous.userId === session.userId) {
        const result = await verifyCode(ctx, previous.id, previous.code);
        // Refuses sign-in rather than sending a new code, which would reset the cap
        if (result === 'exhausted') {
            throw error_1.APIError.from('TOO_MANY_REQUESTS', ERRORS.TOO_MANY_ATTEMPTS);
        }
        if (result === 'verified') {
            await previousSession.set({ ...previous, verifiedInline: true });
            return true;
        }
        return false;
    }
    return false;
}
/**
 * Called by ghostSessionGate for an unverified session it makes anonymous, so
 * a sign-in can replace it and verify an inline `token` against its code.
 */
async function recordUnverifiedSession(ctx, session) {
    const code = ctx.path === routes_1.ROUTES.signInEmail ? ctx.body?.token : undefined;
    await previousSession.set({
        id: session.id,
        userId: session.userId,
        code: typeof code === 'string' ? code : undefined,
    });
}
/** Ghost's email-code device verification on top of Better Auth (plan §3.3). */
const ghostDeviceVerification = (options) => {
    async function issueCode(ctx, session, user) {
        const revoked = () => error_1.APIError.from('UNAUTHORIZED', error_1.BASE_ERROR_CODES.SESSION_EXPIRED);
        const bySession = [{ field: 'id', value: session.id }];
        // Only a live session spends the user's email budget. The limiter takes its
        // own pool connection, so it runs before the transaction, never inside it
        const live = await (await (0, context_1.getCurrentAdapter)(ctx.context.adapter)).findOne({ model: 'session', where: bySession });
        if (!live) {
            throw revoked();
        }
        const limit = await options.emailLimiter().consume({ key: user.id });
        if (!limit.allowed) {
            throw error_1.APIError.from('TOO_MANY_REQUESTS', ERRORS.TOO_MANY_EMAILS);
        }
        const code = node_crypto_1.default.randomInt(0, 1_000_000).toString().padStart(6, '0');
        await (0, context_1.runWithTransaction)(ctx.context.adapter, async () => {
            const adapter = await (0, context_1.getCurrentAdapter)(ctx.context.adapter);
            // Locks the session row, so concurrent sends leave one live code. The
            // cutoff: a session gone by this lock (a suspension, sign-out or
            // replacing sign-in) gets no code; one revoked after the commit still
            // gets an email whose code can't verify a deleted session
            const locked = await adapter.update({
                model: 'session',
                where: bySession,
                update: { updatedAt: new Date() },
            });
            if (!locked) {
                throw revoked();
            }
            await adapter.deleteMany({
                model: 'verification',
                where: [{ field: 'identifier', value: identifierFor(session.id) }],
            });
            await adapter.create({
                model: 'verification',
                data: {
                    identifier: identifierFor(session.id),
                    value: hashCode(ctx.context.secret, session.id, code),
                    expiresAt: new Date(Date.now() + CODE_TTL_MS),
                    attempts: 0,
                },
            });
        });
        try {
            await options.sendCode({
                email: user.email,
                code,
                userAgent: session.userAgent ?? null,
                ipAddress: session.ipAddress ?? null,
                isEmailMfaRequired: options.isEmailMfaRequired(),
            });
        }
        catch (err) {
            ctx.context.logger.error('Sending the device verification code failed', err);
            throw error_1.APIError.from('INTERNAL_SERVER_ERROR', ERRORS.EMAIL_FAILED);
        }
    }
    // A verified code restores the user's email budget, as legacy does
    async function resetEmailLimit(ctx, userId) {
        await options
            .emailLimiter()
            .reset({ key: userId })
            .catch((err) => ctx.context.logger.error('Resetting the verification email limit failed', err));
    }
    async function setDeviceTrust(ctx, userId) {
        if (options.isEmailMfaRequired()) {
            return;
        }
        const cookie = ctx.context.createAuthCookie(exports.DEVICE_TRUST_COOKIE);
        const maxAge = ctx.context.sessionConfig.expiresIn;
        const expiresAt = Math.floor(Date.now() / 1000) + maxAge;
        ctx.setCookie(cookie.name, trustValue(ctx.context.secret, userId, expiresAt), {
            ...cookie.attributes,
            maxAge,
        });
    }
    function clearDeviceTrust(ctx) {
        const cookie = ctx.context.createAuthCookie(exports.DEVICE_TRUST_COOKIE);
        ctx.setCookie(cookie.name, '', { ...cookie.attributes, maxAge: 0 });
    }
    const codeError = (result) => result === 'exhausted'
        ? error_1.APIError.from('TOO_MANY_REQUESTS', ERRORS.TOO_MANY_ATTEMPTS)
        : error_1.APIError.from('UNAUTHORIZED', ERRORS.INVALID_CODE);
    return {
        id: 'ghost-device-verification',
        schema: {
            verification: {
                fields: {
                    attempts: { type: 'number', required: false, defaultValue: 0, input: false },
                },
            },
        },
        hooks: {
            after: [
                {
                    matcher: () => true,
                    handler: (0, api_1.createAuthMiddleware)(async (ctx) => {
                        if (ctx.path === routes_1.ROUTES.signOut) {
                            if (options.isEmailMfaRequired()) {
                                clearDeviceTrust(ctx);
                            }
                            return;
                        }
                        const created = ctx.context.newSession;
                        if (!created || (0, api_1.isAPIError)(ctx.context.returned) || !options.isEnabled()) {
                            return;
                        }
                        // Sign-in replaces the request's unverified session, as legacy regenerates it
                        const previous = await previousSession.get();
                        if (previous && previous.id !== created.session.id) {
                            const adapter = await (0, context_1.getCurrentAdapter)(ctx.context.adapter);
                            await adapter.deleteMany({
                                model: 'verification',
                                where: [{ field: 'identifier', value: identifierFor(previous.id) }],
                            });
                            await adapter.delete({
                                model: 'session',
                                where: [{ field: 'id', value: previous.id }],
                            });
                        }
                        const session = created.session;
                        if (session.verified === true) {
                            if (previous?.verifiedInline) {
                                await resetEmailLimit(ctx, session.userId);
                            }
                            await setDeviceTrust(ctx, session.userId);
                            return;
                        }
                        await issueCode(ctx, session, created.user);
                        throw error_1.APIError.from('FORBIDDEN', options.isEmailMfaRequired() ? ERRORS.TOKEN_REQUIRED : ERRORS.NEW_DEVICE_DETECTED);
                    }),
                },
            ],
        },
        endpoints: {
            /** Emails a new code for the current session (legacy `POST /session/verify`) */
            sendDeviceVerification: (0, api_1.createAuthEndpoint)(routes_1.ROUTES.deviceVerificationSend, { method: 'POST', use: [api_1.sessionMiddleware] }, async (ctx) => {
                const { session, user } = ctx.context.session;
                await issueCode(ctx, session, user);
                return ctx.json({ status: true });
            }),
            /**
             * Verifies the current session with its code (legacy `PUT /session/verify`), replacing
             * it with a new verified session, so a pending token someone else holds never verifies
             */
            verifyDevice: (0, api_1.createAuthEndpoint)(routes_1.ROUTES.deviceVerificationVerify, { method: 'POST', body: zod_1.z.object({ code: zod_1.z.string() }), use: [api_1.sessionMiddleware] }, async (ctx) => {
                const { session, user } = ctx.context.session;
                const pending = session;
                const result = await verifyCode(ctx, session.id, ctx.body.code);
                if (result !== 'verified') {
                    throw codeError(result);
                }
                await resetEmailLimit(ctx, session.userId);
                const verified = await (0, context_1.runWithTransaction)(ctx.context.adapter, async () => {
                    const adapter = await (0, context_1.getCurrentAdapter)(ctx.context.adapter);
                    // The cutoff: a session gone by this delete gets no verified replacement
                    const deleted = await adapter.deleteMany({
                        model: 'session',
                        where: [{ field: 'id', value: session.id }],
                    });
                    if (!deleted) {
                        return null;
                    }
                    // Hooks join the transaction; overrideAll keeps `verified` from its default
                    const created = await ctx.context.internalAdapter.createSession(session.userId, false, {
                        verified: true,
                        origin: pending.origin ?? undefined,
                        ipAddress: session.ipAddress,
                        userAgent: session.userAgent,
                    }, true);
                    // createSession always sets a fresh expiry; keep the pending session's
                    await ctx.context.internalAdapter.updateSession(created.token, {
                        expiresAt: session.expiresAt,
                    });
                    return { ...created, expiresAt: session.expiresAt };
                });
                if (!verified) {
                    throw error_1.APIError.from('UNAUTHORIZED', error_1.BASE_ERROR_CODES.SESSION_EXPIRED);
                }
                // Also marks it new, so this plugin's after hook sets device trust
                await (0, cookies_1.setSessionCookie)(ctx, { session: verified, user });
                return ctx.json({ status: true });
            }),
        },
    };
};
exports.ghostDeviceVerification = ghostDeviceVerification;
