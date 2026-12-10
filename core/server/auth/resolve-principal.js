"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.legacyAdminApi = void 0;
exports.principalFromApiKey = principalFromApiKey;
exports.fromApiKey = fromApiKey;
exports.unlessKeyed = unlessKeyed;
exports.createPrincipalResolver = createPrincipalResolver;
const errors_1 = __importDefault(require("@tryghost/errors"));
const principal_1 = require("./principal");
function incorrectOrigin(expected, received) {
    return new errors_1.default.BadRequestError({
        message: `Request made from incorrect origin. Expected '${expected}' received '${received}'.`,
    });
}
/** The principal for a key that the `api-key` middleware already verified. */
function principalFromApiKey(apiKey, user, method) {
    // Staff tokens have a user and no integration
    if (apiKey.get('user_id') && user) {
        return {
            kind: 'user',
            method: 'staff_token',
            user: (0, principal_1.userView)(user),
            apiKey: (0, principal_1.apiKeyView)(apiKey),
        };
    }
    // A key whose integration row is gone loads an empty, id-less model
    const integration = apiKey.relations?.integration;
    return {
        kind: 'integration',
        method,
        apiKey: (0, principal_1.apiKeyView)(apiKey),
        integration: integration?.id ? (0, principal_1.integrationView)(integration) : null,
    };
}
/** Sets the principal for a verified key, keeping the key middleware's models on the request. */
function applyKeyPrincipal(keyed, apiKey, method) {
    (0, principal_1.applyPrincipal)(keyed, principalFromApiKey(apiKey, keyed.user, method), {
        user: keyed.user,
        apiKey,
    });
}
/** Runs after a key middleware that has no cookie fallback. */
function fromApiKey(method) {
    return function resolveKeyPrincipal(req, _res, next) {
        const keyed = req;
        if (keyed.api_key) {
            applyKeyPrincipal(keyed, keyed.api_key, method);
        }
        else {
            (0, principal_1.applyPrincipal)(keyed, principal_1.ANONYMOUS);
        }
        next();
    };
}
/**
 * Under the legacy engine, runs the session middleware only when no key was
 * verified, so a cookie's user never replaces a key's caller, as under better-auth.
 */
function unlessKeyed(handler) {
    return function skipWhenKeyed(req, res, next) {
        if (req.api_key) {
            return next();
        }
        return handler(req, res, next);
    };
}
/**
 * The legacy engine's Admin API principal, read from what the key and session
 * middleware already set, so `req.user` and `req.api_key` keep their values.
 */
const legacyAdminApi = function resolveLegacyAdminPrincipal(req, _res, next) {
    const keyed = req;
    if (keyed.api_key) {
        applyKeyPrincipal(keyed, keyed.api_key, 'admin_api_key');
    }
    else if (keyed.user) {
        const principal = { kind: 'user', method: 'session', user: (0, principal_1.userView)(keyed.user) };
        (0, principal_1.applyPrincipal)(keyed, principal, { user: keyed.user });
    }
    else {
        (0, principal_1.applyPrincipal)(keyed, principal_1.ANONYMOUS);
    }
    next();
};
exports.legacyAdminApi = legacyAdminApi;
function createPrincipalResolver(deps) {
    /**
     * The cookie branch: Better Auth's session, pinned to the admin origin and
     * to the origin it was created from. An unverified session is anonymous.
     */
    async function resolveSession(req, res) {
        // Fall through to other auth or the final authorization check
        if (!req.headers?.cookie) {
            return null;
        }
        // Lets a route opt out, as with the legacy session (OAuth callbacks)
        const checkOrigin = !res.locals?.bypassCsrfProtection;
        const origin = deps.getOriginOfRequest(req);
        const adminOrigin = deps.getAdminOrigin();
        if (checkOrigin && origin !== adminOrigin) {
            throw incorrectOrigin(adminOrigin, origin);
        }
        const result = await deps.getSession(req.headers);
        if (!result) {
            return null;
        }
        const session = (0, principal_1.sessionView)(result.session);
        // Every session is pinned to its origin; one without is never trusted
        if (!session.origin) {
            return null;
        }
        if (checkOrigin && session.origin !== origin) {
            throw incorrectOrigin(session.origin, origin);
        }
        if (session.verified !== true) {
            return null;
        }
        let user = null;
        try {
            user = await deps.findActiveUser(session.userId);
        }
        catch {
            // A failed lookup is anonymous, as with the legacy session
        }
        return user ? { user, session } : null;
    }
    /**
     * Runs after `api-key/admin.ts`: a verified key wins. The cookie is read
     * only when no Authorization header was sent, so a token that failed
     * verification never falls back to the staff session.
     */
    const adminApi = async function resolveAdminPrincipal(req, res, next) {
        try {
            const keyed = req;
            if (keyed.api_key) {
                applyKeyPrincipal(keyed, keyed.api_key, 'admin_api_key');
                return next();
            }
            const resolved = req.headers?.authorization ? null : await resolveSession(req, res);
            if (resolved) {
                const { user, session } = resolved;
                (0, principal_1.applyPrincipal)(keyed, { kind: 'user', method: 'session', user: (0, principal_1.userView)(user), session }, { user });
            }
            else {
                (0, principal_1.applyPrincipal)(keyed, principal_1.ANONYMOUS);
            }
            next();
        }
        catch (err) {
            next(err);
        }
    };
    return {
        adminApi,
        adminApiWithUrl: fromApiKey('admin_api_key'),
        contentApi: fromApiKey('content_api_key'),
    };
}
