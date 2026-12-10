"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEVICE_COOKIE_NAME = exports.SESSION_COOKIE_NAME = exports.BASE_PATH = void 0;
exports.stripSessionTokens = stripSessionTokens;
exports.createAuth = createAuth;
// Minimal skips Kysely, which only serves direct connections and migrations;
// Ghost brings its own Knex adapter and knex-migrator
const minimal_1 = require("better-auth/minimal");
const api_1 = require("better-auth/api");
const client_ip_1 = require("./client-ip");
const knex_adapter_1 = require("./knex-adapter");
const rate_limit_1 = require("./rate-limit");
const sso_1 = require("./plugins/sso");
const apps_1 = require("./plugins/apps");
const app_clients_1 = require("./plugins/app-clients");
const device_verification_1 = require("./plugins/device-verification");
const session_gate_1 = require("./plugins/session-gate");
const stale_cookies_1 = require("./plugins/stale-cookies");
const staff_lifecycle_1 = require("./plugins/staff-lifecycle");
const routes_1 = require("./routes");
const ghost_models_1 = require("./ghost-models");
exports.BASE_PATH = '/ghost/api/admin/auth';
exports.SESSION_COOKIE_NAME = 'ghost-admin-api-session';
exports.DEVICE_COOKIE_NAME = 'ghost-admin-device';
const CLEARS_FAILED_SIGN_INS = [routes_1.ROUTES.signInEmail, routes_1.ROUTES.resetPassword];
const isPlainObject = (value) => typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;
const omitToken = (value) => {
    const rest = { ...value };
    delete rest.token;
    return rest;
};
/**
 * Removes session tokens from a native response body (plan §10): a top-level
 * `token` (`/sign-in/email`, `/change-password`), `session.token`
 * (`/get-session`) and each session's `token` (`/list-sessions`). The cookie
 * is the only place a session token leaves the server.
 */
function stripSessionTokens(body) {
    if (Array.isArray(body)) {
        return body.map((item) => (isPlainObject(item) ? omitToken(item) : item));
    }
    if (!isPlainObject(body)) {
        return body;
    }
    const stripped = omitToken(body);
    if (isPlainObject(stripped.session)) {
        stripped.session = omitToken(stripped.session);
    }
    return stripped;
}
// `__Host-` forces Path=/, so Ghost must own the whole admin host: its own hostname
// (cookies ignore the port), no subdirectory, which Ghost mounts on every host, and
// no admin URL path, which means a proxy serves Ghost under a prefix
function canUseHostCookies(urlUtils) {
    const adminUrl = urlUtils.getAdminUrl();
    if (!adminUrl) {
        return false;
    }
    const admin = new URL(adminUrl);
    return (admin.hostname !== new URL(urlUtils.getSiteUrl()).hostname &&
        admin.pathname === '/' &&
        !urlUtils.getSubdir());
}
/** Builds the Better Auth instance with Ghost's options (plan §3.1). */
function createAuth(deps) {
    const { urlUtils } = deps;
    // Origin only: Better Auth ignores basePath when baseURL has a path, so the
    // subdirectory goes in basePath, matching where Ghost mounts the request
    const adminOrigin = urlUtils.getAdminOrigin();
    // The cookie lives on the admin origin, so its security follows the admin URL
    const ssl = urlUtils.isSSL(adminOrigin);
    const hostCookies = ssl && canUseHostCookies(urlUtils);
    const cookiePrefix = hostCookies ? '__Host-' : '';
    const cookiePath = hostCookies ? '/' : `${urlUtils.getSubdir()}/ghost`;
    // The other HTTPS prefix, which a URL change may have left behind
    const staleCookies = !ssl
        ? []
        : [exports.SESSION_COOKIE_NAME, exports.DEVICE_COOKIE_NAME].map((name) => hostCookies
            ? { name: `__Secure-${name}`, path: '/ghost' }
            : { name: `__Host-${name}`, path: '/' });
    const appPlugins = deps.apps ? (0, apps_1.appOAuthPlugins)({ adminOrigin }) : [];
    const [, appProvider] = appPlugins;
    return (0, minimal_1.betterAuth)({
        // Also Better Auth's only trusted origin, matching the legacy login-CSRF check
        baseURL: adminOrigin,
        basePath: `${urlUtils.getSubdir()}${exports.BASE_PATH}`,
        // `secrets` stops Better Auth reading BETTER_AUTH_SECRETS from the environment,
        // and `secret` keeps its legacy fallback off BETTER_AUTH_SECRET and AUTH_SECRET
        secret: deps.secret,
        secrets: [{ version: 1, value: deps.secret }],
        database: (0, knex_adapter_1.createKnexAdapter)({
            db: deps.db,
            virtualColumns: ghost_models_1.ghostVirtualColumns,
            createDefaults: ghost_models_1.ghostCreateDefaults,
        }),
        ...ghost_models_1.ghostModelOptions,
        user: {
            ...ghost_models_1.ghostModelOptions.user,
            // Never `password`: additional fields are returned on user objects
            additionalFields: {
                // Filled by column defaults and createDefaults, not by Better Auth
                status: { type: 'string', required: false, input: false },
                slug: { type: 'string', required: false, input: false },
                last_seen: { type: 'date', required: false, input: false },
            },
        },
        session: {
            ...ghost_models_1.ghostModelOptions.session,
            // Better Auth takes seconds
            expiresIn: deps.sessionMaxAgeMs / 1000,
            // Absolute expiry, as with the legacy session
            disableSessionRefresh: true,
            additionalFields: {
                verified: { type: 'boolean', defaultValue: false, input: false },
                origin: { type: 'string', required: false, input: false },
            },
        },
        emailAndPassword: {
            enabled: true,
            disableSignUp: true,
            // emailVerified is virtual and always true, so it proves nothing (plan §4.3)
            requireEmailVerification: false,
            password: {
                hash: (password) => deps.password.hash(password),
                verify: ({ hash, password }) => deps.password.compare(password, hash),
            },
        },
        // On by default in production only
        rateLimit: { enabled: true, customStorage: (0, rate_limit_1.rateLimitStorage)(deps.limiters) },
        disabledPaths: [
            routes_1.ROUTES.signUpEmail,
            routes_1.ROUTES.updateUser,
            routes_1.ROUTES.changeEmail,
            routes_1.ROUTES.deleteUser,
            routes_1.ROUTES.signInSocial,
            ...(0, apps_1.appOAuthDisabledPaths)(appPlugins),
        ],
        hooks: {
            // A password change ends every other session, as PUT /users/password does
            before: (0, api_1.createAuthMiddleware)(async (ctx) => {
                if (ctx.path === routes_1.ROUTES.changePassword) {
                    return { context: { body: { ...ctx.body, revokeOtherSessions: true } } };
                }
                return undefined;
            }),
            after: (0, api_1.createAuthMiddleware)(async (ctx) => {
                // As revokeUserSessions does: so a rollback to legacy can't revive them, and the app
                // tokens go with the sessions
                const changed = ctx.path === routes_1.ROUTES.changePassword && ctx.context.newSession;
                if (changed && !(0, api_1.isAPIError)(ctx.context.returned)) {
                    await deps.db('sessions').where({ user_id: changed.user.id }).del();
                    await (0, app_clients_1.deleteAppTokens)(ctx.context, { userId: changed.user.id });
                }
                // Server-side `auth.api` calls have no request and keep their tokens
                if (!ctx.request) {
                    return undefined;
                }
                const returned = ctx.context.returned;
                // Clears this IP's failed sign-ins, as the compatibility routes do
                if (CLEARS_FAILED_SIGN_INS.includes(ctx.path) && !(0, api_1.isAPIError)(returned)) {
                    const ip = ctx.request.headers.get(client_ip_1.CLIENT_IP_HEADER) ?? undefined;
                    // Awaited, so the next request sees the cleared count
                    await deps.limiters
                        .userLogin()
                        .reset({ ip })
                        .catch((err) => deps.logger.error(err));
                }
                if (Array.isArray(returned) || isPlainObject(returned)) {
                    return ctx.json(stripSessionTokens(returned));
                }
                return undefined;
            }),
        },
        databaseHooks: {
            session: {
                create: {
                    async before(session, ctx) {
                        const data = {};
                        // A rotation (`/change-password` revoking others) replaces the current session
                        const replaced = ctx?.context.session?.session;
                        const rotated = replaced?.userId === session.userId ? replaced : undefined;
                        // Never downgrades: createVerifiedSession passes `verified` itself
                        if (rotated?.verified ||
                            !deps.isStaffDeviceVerificationEnabled() ||
                            (ctx && (await (0, device_verification_1.verifiesNewSession)(session, ctx, deps)))) {
                            data.verified = true;
                        }
                        // Pinned at creation; resolvePrincipal treats a session without one as anonymous
                        if (!session.origin) {
                            const origin = rotated?.origin ?? (ctx?.headers ? deps.getRequestOrigin(ctx.headers) : null);
                            if (origin) {
                                data.origin = origin;
                            }
                        }
                        return { data };
                    },
                },
            },
        },
        plugins: [
            // First, so every other plugin's hooks see the gated request
            (0, session_gate_1.ghostSessionGate)(),
            // Ahead of device verification, whose hook can end a sign-in with an error
            (0, stale_cookies_1.ghostStaleCookies)(staleCookies),
            (0, staff_lifecycle_1.ghostStaffLifecycle)({ sendPasswordResetEmail: deps.sendPasswordResetEmail }),
            (0, sso_1.ghostSso)(),
            (0, device_verification_1.ghostDeviceVerification)({
                isEnabled: deps.isStaffDeviceVerificationEnabled,
                isEmailMfaRequired: deps.isEmailMfaRequired,
                emailLimiter: deps.limiters.verificationEmail,
                sendCode: deps.sendDeviceVerificationCode,
            }),
            (0, apps_1.ghostApps)(appProvider?.options ?? null),
            ...appPlugins,
        ],
        telemetry: { enabled: false },
        logger: {
            log: (level, message, ...args) => deps.logger[level](message, ...args),
        },
        advanced: {
            database: { generateId: ghost_models_1.generateGhostId },
            // Express's req.ip, set by setClientIPHeader; IPv6 counts per /64, as Ghost's limiters key it
            ipAddress: { ipAddressHeaders: [client_ip_1.CLIENT_IP_HEADER], ipv6Subnet: 64 },
            // Pinned: Better Auth turns both checks off when NODE_ENV is test or TEST is set
            disableOriginCheck: false,
            disableCSRFCheck: false,
            // Sets `Secure` and the `__Secure-` name prefix together, on an HTTPS admin URL only;
            // Better Auth has no `__Host-` option, so those cookies set both below
            useSecureCookies: ssl && !hostCookies,
            // Better Auth's own cookies, such as dont_remember, keep a prefix and `Secure` too
            ...(hostCookies && {
                cookiePrefix: '__Host-better-auth',
                defaultCookieAttributes: { secure: true },
            }),
            cookies: {
                session_token: {
                    name: `${cookiePrefix}${exports.SESSION_COOKIE_NAME}`,
                    attributes: {
                        path: cookiePath,
                        sameSite: ssl ? 'none' : 'lax',
                        secure: ssl,
                        httpOnly: true,
                    },
                },
                // Signed and bound to the user; ghostDeviceVerification sets its lifetime
                [device_verification_1.DEVICE_TRUST_COOKIE]: {
                    name: `${cookiePrefix}${exports.DEVICE_COOKIE_NAME}`,
                    attributes: {
                        path: cookiePath,
                        sameSite: ssl ? 'none' : 'lax',
                        secure: ssl,
                        httpOnly: true,
                    },
                },
            },
        },
    });
}
