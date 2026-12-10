"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.toCheckResult = toCheckResult;
exports.getGrantFlags = getGrantFlags;
exports.default = canThis;
const errors_1 = __importDefault(require("@tryghost/errors"));
const role_permissions_1 = require("./role-permissions");
const principal_1 = require("../principal");
const authorize_1 = require("../policy/authorize");
const capabilities_1 = require("../policy/capabilities");
const parse_context_1 = __importDefault(require("./parse-context"));
const models = require('../../models');
/**
 * What a check resolves to: the endpoint filter strips `excludedAttrs` when
 * present, as it does for the hooks' results, and an allowed check is otherwise undefined.
 */
function toCheckResult({ excludedAttrs }) {
    return excludedAttrs ? { excludedAttrs } : undefined;
}
/** The grant flags the model `permissible` hooks still take; they read them by truthiness. */
function getGrantFlags(principal, actType, objType) {
    const granted = (0, capabilities_1.capabilities)(principal).granted.has((0, capabilities_1.capabilityKey)(objType, actType));
    // An integration key's grant is the key's flag; every other principal's is the user's
    if (principal.kind === 'integration') {
        return { hasUserPermission: true, hasApiKeyPermission: granted };
    }
    return { hasUserPermission: granted, hasApiKeyPermission: true };
}
function rolePermissions(roles) {
    return {
        permissions: (0, role_permissions_1.forRoles)(roles.map((role) => role.name)),
        roles: roles.map(({ id, name }) => ({ id, name })),
    };
}
const NO_ACTORS = Object.freeze({ user: null, apiKey: null });
function missingPrincipal() {
    return new errors_1.default.IncorrectUsageError({
        message: 'canThis needs the principal for the user or API key in its context.',
    });
}
/**
 * The actors from the roles authentication put on the principal. A context
 * naming a user or key needs the principal for it, so a caller that drops or
 * mismatches it fails loudly rather than checking as no one.
 */
function actorsFor(context) {
    const principal = context.principal;
    if (context.internal) {
        return NO_ACTORS;
    }
    if (!principal) {
        return context.user || context.api_key ? missingPrincipal() : NO_ACTORS;
    }
    // A staff token acts as its user, so its key's role is not needed
    let user = null;
    if (principal.kind === 'user') {
        user = principal.user;
    }
    else if (principal.kind === 'app') {
        user = principal.actingFor;
    }
    if (user) {
        return user.id === context.user
            ? { user: rolePermissions(user.roles), apiKey: null }
            : missingPrincipal();
    }
    if (principal.kind === 'integration') {
        const matches = !context.user && principal.apiKey.id === context.api_key?.id;
        if (!matches) {
            return missingPrincipal();
        }
        const role = principal.apiKey.role;
        return { user: null, apiKey: rolePermissions(role ? [role] : []) };
    }
    // An app with no user, or an anonymous request; the app is refused before the check
    return context.user || (context.api_key && principal.kind !== 'app')
        ? missingPrincipal()
        : NO_ACTORS;
}
function isAppWithoutUser(context) {
    return context.principal?.kind === 'app' && !context.user;
}
class CanThisResultBuilder {
    buildObjectTypeHandlers(objTypes, actType, context, actors) {
        const objectTypeModelMap = {
            post: models.Post,
            role: models.Role,
            user: models.User,
            setting: models.Settings,
            invite: models.Invite,
            integration: models.Integration,
            comment: models.Comment,
        };
        // Iterate through the object types, i.e. ['post', 'tag', 'user']
        return objTypes.reduce(function (objTypeHandlers, objType) {
            const key = (0, capabilities_1.capabilityKey)(objType, actType);
            // Grab the TargetModel through the objectTypeModelMap
            const TargetModel = objectTypeModelMap[objType];
            // Create the 'handler' for the object type;
            // the '.post()' in canThis(user).edit.post()
            objTypeHandlers[objType] = function (modelOrId, unsafeAttrs, finerScope) {
                let modelId;
                unsafeAttrs = unsafeAttrs || {};
                // If it's an internal request, resolve immediately
                if (context.internal) {
                    return Promise.resolve();
                }
                // Until PLA-639, an app needs a user to act for, whatever its scopes
                if (isAppWithoutUser(context)) {
                    return Promise.reject((0, authorize_1.noPermission)());
                }
                if (typeof modelOrId === 'number' || typeof modelOrId === 'string') {
                    // It's an id already, do nothing
                    modelId = modelOrId;
                }
                else if (modelOrId) {
                    // It's a model, get the id
                    modelId = modelOrId.id;
                }
                // A context missing its principal fails here, not when canThis is called
                if (actors instanceof Error) {
                    return Promise.reject(actors);
                }
                // Only `context.internal` grants everything, never a principal claiming it
                const principal = !context.principal || context.principal.kind === 'internal'
                    ? principal_1.ANONYMOUS
                    : context.principal;
                return Promise.resolve(actors).then(function (loadedPermissions) {
                    // Scopes cap the hooks as they will cap row rules; unscoped principals pass
                    const refusal = (0, authorize_1.scopeRefusal)(principal, key, finerScope);
                    if (refusal) {
                        return Promise.reject(refusal);
                    }
                    // Offer a chance for the TargetModel to override the results
                    if (TargetModel && typeof TargetModel.permissible === 'function') {
                        const { hasUserPermission, hasApiKeyPermission } = getGrantFlags(principal, actType, objType);
                        return TargetModel.permissible(modelId, actType, context, unsafeAttrs, loadedPermissions, hasUserPermission, hasApiKeyPermission);
                    }
                    return (0, authorize_1.authorize)(principal, actType, objType, {
                        resource: modelId,
                        attrs: unsafeAttrs,
                        finerScope,
                    }).then(toCheckResult);
                });
            };
            return objTypeHandlers;
        }, {});
    }
    beginCheck(rawContext) {
        // Get context.user, context.api_key and context.app
        const context = (0, parse_context_1.default)(rawContext);
        return this.buildHandlers(context, actorsFor(context));
    }
    buildHandlers(context, actors) {
        // Iterate through the actions and their related object types
        for (const [actType, objTypes] of Object.entries(role_permissions_1.actionsMap)) {
            // Build up the object type handlers;
            // the '.post()' parts in canThis(user).edit.post()
            const objTypeHandlers = this.buildObjectTypeHandlers(objTypes, actType, context, actors);
            // Define a property for the action on the result;
            // the '.edit' in canThis(user).edit.post()
            Object.defineProperty(this, actType, {
                writable: false,
                enumerable: false,
                configurable: false,
                value: objTypeHandlers,
            });
        }
        // Return this for chaining
        return this;
    }
}
function canThis(context) {
    const result = new CanThisResultBuilder();
    return result.beginCheck(context);
}
