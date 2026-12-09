"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ghostSessionGate = void 0;
exports.withoutSessionCookie = withoutSessionCookie;
const api_1 = require("better-auth/api");
const crypto_1 = require("better-auth/crypto");
const routes_1 = require("../routes");
const device_verification_1 = require("./device-verification");
const staff_status_1 = require("../../../../shared/staff-status");
const staff_lifecycle_1 = require("./staff-lifecycle");
const request_cookies_1 = require("../request-cookies");
/**
 * The request's headers without its session cookie, so the endpoint runs
 * anonymous. Other pairs keep their wire form: parseCookies decodes values,
 * which Headers can reject, and drops pairs it can't parse.
 */
function withoutSessionCookie(ctx) {
    const name = ctx.context.authCookies.sessionToken.name;
    return (0, request_cookies_1.cookieHeaders)((0, request_cookies_1.cookiePairs)(ctx.headers?.get('cookie')).filter((p) => p.name !== name));
}
// The token of a signed cookie value, as getSignedCookie checks it, or null
async function signedToken(raw, secret) {
    const value = (0, request_cookies_1.decodeCookieValue)(raw);
    const dot = value.lastIndexOf('.');
    if (dot < 1) {
        return null;
    }
    const token = value.slice(0, dot);
    const signature = value.slice(dot + 1);
    return (0, crypto_1.constantTimeEqual)(signature, await (0, crypto_1.makeSignature)(token, secret)) ? token : null;
}
/**
 * The copies of a repeated session cookie that are live sessions here. A
 * sibling host can set the same name on a parent domain (cookie tossing); its
 * token is forged or unknown here, so normally only the real copy is live.
 */
async function liveSessionCopies(ctx, copies) {
    const live = [];
    for (const copy of copies) {
        const token = await signedToken(copy.value, ctx.context.secret);
        const found = token ? await ctx.context.internalAdapter.findSession(token) : null;
        if (token && found && new Date(found.session.expiresAt).getTime() > Date.now()) {
            live.push({ copy, token, found });
        }
    }
    ctx.context.logger.warn(`Request sent ${copies.length} session cookies (${(0, request_cookies_1.duplicateOutcome)(live.length)})`);
    return live;
}
// Sign-out revokes every copy signed here, without deciding which is the browser's own
async function revokeSessionCopies(ctx, copies) {
    const tokens = new Set();
    for (const copy of copies) {
        const token = await signedToken(copy.value, ctx.context.secret);
        if (token) {
            tokens.add(token);
        }
    }
    ctx.context.logger.warn(`Sign-out sent ${copies.length} session cookies (${(0, request_cookies_1.duplicateOutcome)(tokens.size)})`);
    if (tokens.size) {
        await ctx.context.internalAdapter.deleteSessions([...tokens]);
    }
}
/**
 * Decides, from one lookup, whether the request's session cookie reaches the
 * endpoint (plan §5.4). Listed first, so it runs before every other plugin's
 * hooks. A session whose user is no longer active (one that outlived a
 * suspension in the create/revoke race) is deleted; an unverified one is
 * anonymous outside device verification and sign-out. Either way the
 * endpoint runs without the cookie, as resolvePrincipal treats it. A repeated
 * session cookie is narrowed to its one live copy first, or the request runs
 * anonymous; sign-out instead revokes every signed copy at once.
 */
const ghostSessionGate = () => ({
    id: 'ghost-session-gate',
    hooks: {
        before: [
            {
                matcher: (ctx) => !!ctx.headers?.get('cookie'),
                handler: (0, api_1.createAuthMiddleware)(async (ctx) => {
                    const name = ctx.context.authCookies.sessionToken.name;
                    const pairs = (0, request_cookies_1.cookiePairs)(ctx.headers?.get('cookie'));
                    const copies = pairs.filter((p) => p.name === name);
                    if (ctx.path === routes_1.ROUTES.signOut) {
                        // Sign-out deletes a single session itself, so it needs no lookup
                        if (copies.length > 1) {
                            await revokeSessionCopies(ctx, copies);
                            return { context: { headers: withoutSessionCookie(ctx) } };
                        }
                        return;
                    }
                    let token;
                    let found;
                    // Only the chosen copy, when the request sent several
                    let headers;
                    if (copies.length > 1) {
                        const [picked, ...others] = await liveSessionCopies(ctx, copies);
                        if (!picked || others.length) {
                            return { context: { headers: withoutSessionCookie(ctx) } };
                        }
                        ({ token, found } = picked);
                        headers = (0, request_cookies_1.cookieHeaders)(pairs.filter((p) => p.name !== name || p === picked.copy));
                    }
                    else {
                        token = await ctx.getSignedCookie(name, ctx.context.secret);
                        found = token ? await ctx.context.internalAdapter.findSession(token) : null;
                    }
                    if (!token || !found) {
                        return;
                    }
                    if (!(0, staff_status_1.isActiveStaffStatus)((0, staff_lifecycle_1.staffStatus)(found.user))) {
                        await ctx.context.internalAdapter.deleteSession(token);
                        return { context: { headers: withoutSessionCookie(ctx) } };
                    }
                    // An additional field Better Auth returns but doesn't type
                    const { session } = found;
                    const verified = 'verified' in session ? session.verified : undefined;
                    if (verified === true || (0, device_verification_1.allowsUnverifiedSession)(ctx.path)) {
                        return headers && { context: { headers } };
                    }
                    await (0, device_verification_1.recordUnverifiedSession)(ctx, session);
                    return { context: { headers: withoutSessionCookie(ctx) } };
                }),
            },
        ],
    },
});
exports.ghostSessionGate = ghostSessionGate;
