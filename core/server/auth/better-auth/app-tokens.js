"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.APP_PROVIDER_ID = exports.appTokenRequestSchema = void 0;
exports.createAppTokens = createAppTokens;
exports.appTokensAuth = appTokensAuth;
exports.default = getAppTokens;
const errors_1 = __importDefault(require("@tryghost/errors"));
const zod_1 = require("zod");
const better_auth_1 = require("../../../composition/better-auth");
/** An app user token for an app session, bound to the staff session it was issued in. */
exports.appTokenRequestSchema = zod_1.z.object({
    installationId: zod_1.z.string(),
    userId: zod_1.z.string(),
    sessionId: zod_1.z.string(),
    /** The provider checks no scopes, so these must be the installation's approved ones */
    scopes: zod_1.z.array(zod_1.z.string()).readonly(),
});
/** App tokens from Better Auth's OAuth provider, through Ghost's `ghostApps` plugin. */
function createAppTokens(deps) {
    const availability = () => {
        if (!deps.isBetterAuth()) {
            return 'legacy_engine';
        }
        return deps.getAuth().hasAppProvider ? 'ready' : 'needs_restart';
    };
    /** Ghost's app endpoints, or null while the provider isn't registered */
    const ready = () => (availability() === 'ready' ? deps.getAuth().api : null);
    return {
        availability,
        async reconcileClient(installation) {
            await ready()?.reconcileAppClient({
                body: {
                    installationId: installation.id,
                    active: installation.active,
                    scopes: installation.scopes,
                },
            });
        },
        async issue(request) {
            const api = ready();
            if (!api) {
                throw new errors_1.default.InternalServerError({
                    message: `App tokens are unavailable (${availability()}), so none can be issued.`,
                });
            }
            const { token, refused } = await api.issueAppUserToken({ body: request });
            return token ? { accessToken: token.accessToken, expiresIn: token.expiresIn } : { refused };
        },
        async validate(token) {
            const api = ready();
            const validated = api ? (await api.validateAppToken({ body: { token } })).token : null;
            return validated
                ? {
                    ...validated,
                    session: { ...validated.session, expiresAt: new Date(validated.session.expiresAt) },
                }
                : null;
        },
    };
}
/** The OAuth provider plugin's id. */
exports.APP_PROVIDER_ID = 'oauth-provider';
/** What app tokens need from a Better Auth instance. */
function appTokensAuth(auth) {
    return {
        api: auth.api,
        hasAppProvider: auth.options.plugins?.some(({ id }) => id === exports.APP_PROVIDER_ID) ?? false,
    };
}
let appTokens;
/** Safe under either engine: Better Auth is loaded only once app tokens are used under it. */
function getAppTokens() {
    appTokens ??= createAppTokens({
        isBetterAuth: () => require('../index').isBetterAuth,
        getAuth: () => appTokensAuth((0, better_auth_1.getBetterAuth)()),
    });
    return appTokens;
}
