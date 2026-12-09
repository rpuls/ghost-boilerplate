"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rateLimitStorage = rateLimitStorage;
const routes_1 = require("./routes");
const SESSION = '/session/';
const PASSWORD_RESET = '/authentication/password_reset/';
const SESSION_VERIFY = '/session/verify/';
// Each native credential route counts against its compatibility route's limiters
const ROUTE_LIMITERS = {
    // POST /session
    [routes_1.ROUTES.signInEmail]: { route: SESSION, limiters: ['globalBlock', 'userLogin'] },
    // Sends an email per request, like POST /authentication/password_reset
    [routes_1.ROUTES.signInMagicLink]: { route: PASSWORD_RESET, limiters: ['globalReset', 'userReset'] },
    // POST /authentication/password_reset
    [routes_1.ROUTES.requestPasswordReset]: { route: PASSWORD_RESET, limiters: ['globalReset', 'userReset'] },
    // PUT /authentication/password_reset
    [routes_1.ROUTES.resetPassword]: { route: PASSWORD_RESET, limiters: ['globalBlock'] },
    // Check the current password; PUT /users/password has no limit, so these get their own
    [routes_1.ROUTES.changePassword]: { route: routes_1.ROUTES.changePassword, limiters: ['globalBlock'] },
    [routes_1.ROUTES.verifyPassword]: { route: routes_1.ROUTES.verifyPassword, limiters: ['globalBlock'] },
    // POST and PUT /session/verify
    [routes_1.ROUTES.deviceVerificationSend]: { route: SESSION_VERIFY, limiters: ['sendVerificationCode'] },
    [routes_1.ROUTES.deviceVerificationVerify]: { route: SESSION_VERIFY, limiters: ['userVerification'] },
};
// Their Express middleware keys these on `req.path`, as Admin calls it
const PATH_KEYED = new Set(['globalBlock', 'globalReset']);
/**
 * Better Auth rate-limit storage over Ghost's limiters. Their own `spam`
 * settings apply, so Better Auth's window and max are ignored, and paths
 * that take no credential are not limited.
 */
function rateLimitStorage(limiters) {
    return {
        async consume(rateLimitKey) {
            // Better Auth's key is `${ip}|${path}`; neither part contains `|`
            const [ip, path = ''] = rateLimitKey.split('|');
            const mapped = ROUTE_LIMITERS[path];
            if (!mapped) {
                return { allowed: true, retryAfter: null };
            }
            // In order, so a blocked request stops before the next limiter counts it
            for (const name of mapped.limiters) {
                const result = await limiters[name]().consume({
                    ip,
                    key: PATH_KEYED.has(name) ? mapped.route : undefined,
                });
                if (!result.allowed) {
                    return { allowed: false, retryAfter: Math.ceil(result.retryAfterMs / 1000) };
                }
            }
            return { allowed: true, retryAfter: null };
        },
    };
}
