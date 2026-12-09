"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ANONYMOUS = void 0;
exports.userView = userView;
exports.apiKeyView = apiKeyView;
exports.sessionView = sessionView;
exports.integrationView = integrationView;
exports.applyPrincipal = applyPrincipal;
const errors_1 = __importDefault(require("@tryghost/errors"));
const deep_freeze_1 = require("../../shared/deep-freeze");
function relationNotLoaded(model, relation) {
    return new errors_1.default.IncorrectUsageError({
        message: `A ${model} view needs the ${model} loaded with its ${relation}.`,
    });
}
function roleView(role) {
    const { id } = role;
    const name = role.get('name');
    // A role without both would grant nothing it should, so fail loudly
    if (typeof id !== 'string' || typeof name !== 'string') {
        throw new errors_1.default.IncorrectUsageError({
            message: 'A role view needs a role with an id and name.',
        });
    }
    return Object.freeze({ id, name });
}
function userView(user) {
    // Missing roles would deny every check, so fail loudly instead
    const roles = user.relations?.roles;
    if (!roles) {
        throw relationNotLoaded('user', 'roles');
    }
    return Object.freeze({
        id: user.id,
        email: user.get('email'),
        name: user.get('name'),
        status: user.get('status'),
        roles: Object.freeze(roles.models.map(roleView)),
    });
}
function apiKeyView(apiKey) {
    const type = apiKey.get('type');
    // Bookshelf leaves no relation for a null role_id, as on content keys, which skip loading it
    const role = apiKey.relations?.role;
    if (!role && (apiKey.get('role_id') ?? null) !== null) {
        throw relationNotLoaded('key', 'role');
    }
    return Object.freeze({
        id: apiKey.id,
        type,
        user_id: apiKey.get('user_id') ?? null,
        integration_id: apiKey.get('integration_id') ?? null,
        role: role?.id ? roleView(role) : null,
    });
}
// Picked field by field, so the session token never rides on req.auth
function sessionView(session) {
    return Object.freeze({
        id: session.id,
        userId: session.userId,
        expiresAt: new Date(session.expiresAt).getTime(),
        verified: session.verified ?? null,
        origin: session.origin ?? null,
    });
}
function integrationView(integration) {
    return Object.freeze({
        id: integration.id,
        type: integration.get('type'),
        slug: integration.get('slug'),
    });
}
exports.ANONYMOUS = Object.freeze({ kind: 'anonymous' });
function missingModel(kind, model) {
    return new errors_1.default.IncorrectUsageError({
        message: `A '${kind}' principal needs its ${model} model.`,
    });
}
/**
 * Sets `req.auth`, frozen, and `req.user` and `req.api_key` from the models
 * behind it. An anonymous principal leaves `req.user` alone, as the legacy
 * session middleware does, since an earlier middleware may have set it. An
 * app principal sets `req.user` to the user it acts for, or none, and clears
 * `req.api_key`.
 */
function applyPrincipal(req, principal, models = {}) {
    switch (principal.kind) {
        case 'user':
            if (!models.user) {
                throw missingModel(principal.kind, 'user');
            }
            req.user = models.user;
            req.api_key = models.apiKey ?? null;
            break;
        case 'integration':
            if (!models.apiKey) {
                throw missingModel(principal.kind, 'api key');
            }
            req.api_key = models.apiKey;
            break;
        case 'app':
            // Acts as `actingFor` when set, else as no user; never as a key
            if (principal.actingFor?.id !== models.user?.id) {
                throw new errors_1.default.IncorrectUsageError({
                    message: "An 'app' principal's user model must match its actingFor user.",
                });
            }
            req.user = principal.actingFor ? (models.user ?? null) : null;
            req.api_key = null;
            break;
        case 'anonymous':
            break;
        default:
            // Unmapped kinds would otherwise reach permissions as a public context
            throw new errors_1.default.IncorrectUsageError({
                message: `No request mapping for principal kind '${principal.kind}'.`,
            });
    }
    // Fresh root and scopes, so deepFreeze walks every field and never freezes the caller's array
    const scopes = 'scopes' in principal && principal.scopes ? [...principal.scopes] : undefined;
    req.auth = (0, deep_freeze_1.deepFreeze)(scopes ? { ...principal, scopes } : { ...principal });
}
