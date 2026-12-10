"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ghostStaleCookies = void 0;
const api_1 = require("better-auth/api");
const cookies_1 = require("better-auth/cookies");
const routes_1 = require("../routes");
const CLEARING_PATHS = [routes_1.ROUTES.signOut, routes_1.ROUTES.deviceVerificationVerify];
/**
 * Expires Ghost's cookies under the name prefix no longer in use: a URL change
 * that switches between `__Secure-` and `__Host-` leaves them behind, still
 * holding a live session. Runs where Ghost's cookies change anyway: any new
 * session, device verification and sign-out.
 */
const ghostStaleCookies = (stale) => ({
    id: 'ghost-stale-cookies',
    options: { stale },
    hooks: {
        after: [
            {
                matcher: (ctx) => stale.length > 0 && !!ctx.headers?.get('cookie'),
                handler: (0, api_1.createAuthMiddleware)(async (ctx) => {
                    if (!ctx.context.newSession && !CLEARING_PATHS.includes(ctx.path)) {
                        return;
                    }
                    const sent = (0, cookies_1.parseCookies)(ctx.headers?.get('cookie') ?? '');
                    for (const { name, path } of stale) {
                        if (sent.has(name)) {
                            // Both prefixes need Secure; a `__Host-` entry's path is `/`
                            ctx.setCookie(name, '', {
                                path,
                                secure: true,
                                httpOnly: true,
                                sameSite: 'none',
                                maxAge: 0,
                            });
                        }
                    }
                }),
            },
        ],
    },
});
exports.ghostStaleCookies = ghostStaleCookies;
