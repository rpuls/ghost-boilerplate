"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ghostApps = exports.APP_OAUTH_MOUNTED_PATHS = void 0;
exports.appProviderOptions = appProviderOptions;
exports.appOAuthPlugins = appOAuthPlugins;
exports.appOAuthDisabledPaths = appOAuthDisabledPaths;
const errors_1 = __importDefault(require("@tryghost/errors"));
const context_1 = require("@better-auth/core/context");
const api_1 = require("better-auth/api");
const api_2 = require("better-auth/api");
const plugins_1 = require("better-auth/plugins");
const oauth_provider_1 = require("@better-auth/oauth-provider");
const zod_1 = require("zod");
const ghost_models_1 = require("../ghost-models");
const app_clients_1 = require("./app-clients");
const app_token_prefix_1 = require("../../app-token-prefix");
const app_tokens_1 = require("../app-tokens");
/** The provider's options, shared with the test that compares client rows with its own. */
function appProviderOptions({ adminOrigin }) {
    // No client can reach the authorize endpoint, so neither page is ever shown
    const adminPage = `${adminOrigin}/ghost/`;
    return {
        schema: ghost_models_1.ghostOAuthProviderSchema,
        loginPage: adminPage,
        consentPage: adminPage,
        // Ghost holds every token to the installation's approved scopes itself
        scopes: [],
        // Ghost issues every token itself, so the token endpoint accepts no grant and the
        // authorize endpoint answers 404
        grantTypes: [],
        // Provider-wide; ID tokens are only for apps
        idTokenExpiresIn: 300,
        prefix: { opaqueAccessToken: app_token_prefix_1.APP_TOKEN_PREFIX },
        // Clients are written by Ghost; nobody manages them through the provider's endpoints
        clientPrivileges: () => false,
    };
}
/** The provider and the jwt plugin it signs with, registered only while apps can use them. */
function appOAuthPlugins(options) {
    return [
        (0, plugins_1.jwt)({ schema: ghost_models_1.ghostJwtSchema, disableSettingJwtHeader: true }),
        (0, oauth_provider_1.oauthProvider)(appProviderOptions(options)),
    ];
}
/**
 * The provider and jwt routes left mounted. Ghost issues and validates app tokens through the
 * provider's server API, so it serves none of them.
 */
exports.APP_OAUTH_MOUNTED_PATHS = [];
/**
 * Every path the plugins declare but the mounted ones, so a route an upgrade adds is disabled
 * too. Server-only paths are included: the provider serves its metadata paths from `onRequest`.
 */
function appOAuthDisabledPaths(plugins) {
    const paths = plugins.flatMap((plugin) => Object.values(plugin.endpoints ?? {}).map((endpoint) => endpoint.path));
    return [...new Set(paths)].filter((path) => !!path && !exports.APP_OAUTH_MOUNTED_PATHS.includes(path));
}
/**
 * Ghost's app endpoints, all server-only. With `app-clients.ts`, the one place that knows the
 * provider's table layout. Registered always, so `auth.api`'s type doesn't depend on the `apps`
 * flag; only `AppTokens` calls them, and only once the provider is registered.
 *
 * `providerOptions` are the registered provider plugin's own, which carry its defaults, or null
 * when it isn't registered.
 */
const ghostApps = (providerOptions) => ({
    id: 'ghost-apps',
    endpoints: {
        /** Makes an installation's user client match it; see `reconcileAppUserClient`. */
        reconcileAppClient: api_2.createAuthEndpoint.serverOnly({ method: 'POST', body: app_clients_1.appClientInstallationSchema }, async (ctx) => {
            await (0, app_clients_1.reconcileAppUserClient)(await (0, context_1.getCurrentAdapter)(ctx.context.adapter), ctx.body);
            return ctx.json({ status: true });
        }),
        /**
         * An app user token for an installation's user client, bound to a staff session of the
         * user's that is verified and unexpired, and lasting no longer than it. The provider
         * checks no scopes when issuing, so `scopes` must already be narrowed to the
         * installation's approved scopes; any the client doesn't list are dropped. The client's
         * scopes apply only here: each request a token makes is authorised from the
         * installation's scopes approved at the time. No refresh or ID token is issued.
         */
        issueAppUserToken: api_2.createAuthEndpoint.serverOnly({ method: 'POST', body: app_tokens_1.appTokenRequestSchema }, async (ctx) => {
            const refuse = (refused) => ctx.json({ token: null, refused });
            const options = registered(providerOptions);
            const owner = { installationId: ctx.body.installationId, kind: 'user' };
            // The provider's own typed row; `appClientOwnerOf` parses the metadata Ghost wrote into it
            const client = await (0, oauth_provider_1.getOAuthProviderApi)(ctx, options).getClient((0, app_clients_1.appClientId)(owner));
            const user = await ctx.context.internalAdapter.findUserById(ctx.body.userId);
            if (!client || client.disabled || !isClientOf(client, owner)) {
                return refuse('client_unavailable');
            }
            if (!user) {
                return refuse('user_not_found');
            }
            const session = await findStaffSession(ctx, ctx.body.sessionId);
            if (!isUsableStaffSession(session, ctx.body.userId)) {
                return refuse('session_unavailable');
            }
            // Validation stops accepting the token when the session ends, so it lasts no longer
            const sessionSecondsLeft = Math.floor((session.expiresAt.getTime() - Date.now()) / 1000);
            const provider = (0, oauth_provider_1.getOAuthProviderApi)(ctx, {
                ...options,
                accessTokenExpiresIn: Math.min(options.accessTokenExpiresIn ?? DEFAULT_ACCESS_TOKEN_SECONDS, sessionSecondsLeft),
            }, app_clients_1.APP_SESSION_GRANT);
            const allowed = new Set(client.scopes ?? []);
            const scopes = [...new Set(ctx.body.scopes)].filter((scope) => allowed.has(scope));
            const issued = await provider.issueTokens({
                client,
                user,
                scopes,
                sessionId: ctx.body.sessionId,
            });
            return ctx.json({
                refused: null,
                token: {
                    accessToken: issued.access_token,
                    expiresIn: issued.expires_in,
                },
            });
        }),
        /** Who an app token acts for, or null unless it is an active app user token. */
        validateAppToken: api_2.createAuthEndpoint.serverOnly({ method: 'POST', body: zod_1.z.object({ token: zod_1.z.string() }) }, async (ctx) => {
            const provider = (0, oauth_provider_1.getOAuthProviderApi)(ctx, registered(providerOptions));
            let payload;
            try {
                payload = await provider.validateAccessToken(ctx.body.token);
            }
            catch (err) {
                if ((0, api_1.isAPIError)(err)) {
                    return ctx.json({ token: null });
                }
                throw err;
            }
            const parsed = appUserTokenPayloadSchema.safeParse(payload);
            if (!parsed.success) {
                return ctx.json({ token: null });
            }
            const { client_id: clientId, sub: userId, sid: sessionId } = parsed.data;
            const client = await provider.getClient(clientId);
            const owner = client ? (0, app_clients_1.appClientOwnerOf)(client) : null;
            // The provider checks the session exists and hasn't expired, but not that it's verified
            const session = await findStaffSession(ctx, sessionId);
            if (owner?.kind !== 'user' || !isUsableStaffSession(session, userId)) {
                return ctx.json({ token: null });
            }
            const validated = {
                installationId: owner.installationId,
                userId,
                session: {
                    id: session.id,
                    expiresAt: session.expiresAt,
                    origin: session.origin ?? null,
                },
            };
            return ctx.json({ token: validated });
        }),
    },
});
exports.ghostApps = ghostApps;
/**
 * What validation needs of an introspected token. A JWT access token has an audience; apps never
 * get one. App user tokens are always issued with a user and a staff session.
 */
const appUserTokenPayloadSchema = zod_1.z.object({
    active: zod_1.z.literal(true),
    aud: zod_1.z.never().optional(),
    client_id: zod_1.z.string(),
    sub: zod_1.z.string(),
    sid: zod_1.z.string(),
});
/** What app tokens need of a staff session row; the adapter returns the other columns too. */
const staffSessionRowSchema = zod_1.z.object({
    id: zod_1.z.string(),
    userId: zod_1.z.string(),
    expiresAt: zod_1.z.union([zod_1.z.date(), zod_1.z.string(), zod_1.z.number()]).pipe(zod_1.z.coerce.date()),
    verified: zod_1.z.boolean().nullish(),
    origin: zod_1.z.string().nullish(),
});
// The provider's default app user token lifetime
const DEFAULT_ACCESS_TOKEN_SECONDS = 3600;
async function findStaffSession(ctx, sessionId) {
    const adapter = await (0, context_1.getCurrentAdapter)(ctx.context.adapter);
    const row = await adapter.findOne({
        model: 'session',
        where: [{ field: 'id', value: sessionId }],
    });
    const parsed = staffSessionRowSchema.safeParse(row);
    return parsed.success ? parsed.data : null;
}
/** A staff session an app token can be issued in or used with: the user's, verified, unexpired */
function isUsableStaffSession(session, userId) {
    return (!!session &&
        session.userId === userId &&
        session.verified === true &&
        session.expiresAt > new Date());
}
function registered(providerOptions) {
    if (!providerOptions) {
        throw new errors_1.default.IncorrectUsageError({
            message: "Better Auth's OAuth provider is not registered",
        });
    }
    return providerOptions;
}
function isClientOf(client, owner) {
    const found = (0, app_clients_1.appClientOwnerOf)(client);
    return found?.installationId === owner.installationId && found.kind === owner.kind;
}
