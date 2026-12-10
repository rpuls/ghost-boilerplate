"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.appTokenOf = appTokenOf;
exports.createAppTokenAuthentication = createAppTokenAuthentication;
exports.appTokenAuthentication = appTokenAuthentication;
exports.unlessAppToken = unlessAppToken;
const errors_1 = __importDefault(require("@tryghost/errors"));
const principal_1 = require("./principal");
const staff_users_1 = require("./staff-users");
const app_token_prefix_1 = require("./app-token-prefix");
/**
 * The app token in an `Authorization` header. Any Bearer credential that looks like an app
 * token, in any case or spacing, is claimed: a malformed one is refused here rather than left to
 * the key check and the cookie. The scheme is case-insensitive; a valid token is
 * `Bearer ghost_app_…` with one space and nothing after it.
 */
function appTokenOf(header) {
    const bearer = /^bearer\s+(.*)$/is.exec(header ?? '');
    if (!bearer || !bearer[1].trimStart().toLowerCase().startsWith(app_token_prefix_1.APP_TOKEN_PREFIX)) {
        return null;
    }
    const valid = new RegExp(`^bearer (${app_token_prefix_1.APP_TOKEN_PREFIX}\\S+)$`, 'i').exec(header ?? '');
    return valid?.[1].startsWith(app_token_prefix_1.APP_TOKEN_PREFIX) ? { token: valid[1] } : 'malformed';
}
function refused(message) {
    return new errors_1.default.UnauthorizedError({ message, code: 'APP_TOKEN_INVALID' });
}
/**
 * Admin API authentication for app tokens, which `gateAppRequests` runs ahead of every route.
 * It acts only on `Authorization: Bearer ghost_app_…`; every other request passes untouched. A
 * token that is refused for any reason is an error here, never a fall back to the staff cookie.
 *
 * The installation, the user and the staff session are read on every call, and the scopes
 * come from the installation's approved manifest, so a suspension, an uninstall or an
 * OAuth client out of step with its installation grants nothing.
 */
function createAppTokenAuthentication(deps) {
    async function principalFor(token) {
        if (!deps.isAppsEnabled()) {
            throw refused('Apps are not enabled on this site.');
        }
        const validated = await deps.validate(token);
        if (!validated) {
            throw refused('The app token is invalid or has expired.');
        }
        const [installation, user] = await Promise.all([
            deps.findInstallation(validated.installationId),
            deps.findActiveUser(validated.userId),
        ]);
        if (installation?.status !== 'active') {
            throw refused('The app is not active.');
        }
        if (!user) {
            throw refused('The staff user behind the app token is not active.');
        }
        return {
            principal: {
                kind: 'app',
                method: 'app_user_token',
                app: { id: installation.id },
                actingFor: (0, principal_1.userView)(user),
                session: (0, principal_1.sessionView)({
                    ...validated.session,
                    userId: validated.userId,
                    verified: true,
                }),
                scopes: [...installation.scopes],
            },
            user,
        };
    }
    return async function authenticateAppToken(req, _res, next) {
        const claimed = appTokenOf(req.headers?.authorization);
        if (!claimed) {
            return next();
        }
        try {
            if (claimed === 'malformed') {
                throw refused('The app token is malformed.');
            }
            const { principal, user } = await principalFor(claimed.token);
            (0, principal_1.applyPrincipal)(req, principal, { user });
            next();
        }
        catch (err) {
            next(err);
        }
    };
}
/**
 * The middleware as `gateAppRequests` runs it under the `better-auth` engine. Every dependency is
 * read per call: the app installations service and Better Auth are built by boot.
 */
function appTokenAuthentication() {
    return createAppTokenAuthentication({
        isAppsEnabled: () => require('../../shared/labs').isSet('apps'),
        validate: (token) => require('./better-auth/app-tokens').default().validate(token),
        findInstallation: (id) => require('../services/app-installations').default.service.readAccess(id),
        findActiveUser: staff_users_1.findActiveStaffUser,
    });
}
/** Skips `handler` for a request an app token already authenticated. */
function unlessAppToken(handler) {
    return function skipForAppToken(req, res, next) {
        if (req.auth?.kind === 'app') {
            return next();
        }
        return handler(req, res, next);
    };
}
