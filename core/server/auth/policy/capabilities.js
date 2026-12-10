"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.capabilityKey = capabilityKey;
exports.capabilities = capabilities;
const permissions_data_1 = require("../permissions/permissions-data");
const rolePermissions = __importStar(require("../permissions/role-permissions"));
const scopes_1 = require("./scopes");
function capabilityKey(objectType, action) {
    return `${objectType}:${action}`;
}
const ALL = new Set(Object.entries(permissions_data_1.permissions).flatMap(([objectType, actions]) => actions.map((action) => capabilityKey(objectType, action))));
const NONE = new Set();
// Grants are code, so each role's keys are built once at import
const byRole = new Map(rolePermissions
    .roleNames()
    .map((name) => [
    name,
    new Set(rolePermissions
        .forRoles([name])
        .map((perm) => capabilityKey(perm.object_type, perm.action_type))),
]));
function roleGrants(roles) {
    return roles.reduce((all, role) => all.union(byRole.get(role) ?? NONE), NONE);
}
/** A staff user's grants; Owner is granted every key. */
function staffGrants(roles) {
    return roles.includes('Owner') ? ALL : roleGrants(roles);
}
/** Scopes as exact keys; `post:*` expands to every action of that type and its finer scopes. */
function toKeys(scopes) {
    // Missing scopes allow nothing, whatever the type promises
    if (!Array.isArray(scopes)) {
        return NONE;
    }
    return new Set(scopes.flatMap((scope) => {
        const parts = scope.split(':');
        // Only a whole `type:*` is a wildcard; anything else must match a key exactly
        if (parts.length !== 2 || parts[1] !== '*') {
            return [scope];
        }
        const [objectType] = parts;
        const actions = Object.hasOwn(permissions_data_1.permissions, objectType)
            ? permissions_data_1.permissions[objectType]
            : [];
        return [
            ...actions.map((each) => capabilityKey(objectType, each)),
            ...(0, scopes_1.finerScopesOf)(objectType),
        ];
    }));
}
const names = (roles) => roles.map((role) => role.name);
function granted(principal) {
    switch (principal.kind) {
        case 'internal':
            return ALL;
        case 'anonymous':
            return NONE;
        case 'user':
            return staffGrants(names(principal.user.roles));
        // A legacy key takes its integration role's grants, with no Owner bypass
        case 'integration':
            return principal.apiKey.role ? roleGrants([principal.apiKey.role.name]) : NONE;
        // With no user to act for, an app is granted exactly its scopes
        case 'app':
            return principal.actingFor
                ? staffGrants(names(principal.actingFor.roles))
                : toKeys(principal.scopes);
        // A kind this doesn't know is granted nothing
        default: {
            // Fails the type check until a new kind is handled above
            const unhandled = principal;
            void unhandled;
            return NONE;
        }
    }
}
// Only one scope source exists per principal today; app tokens will intersect theirs here
function scopeLimit(principal) {
    switch (principal.kind) {
        case 'internal':
        case 'anonymous':
            return 'unlimited';
        // An app is always scoped, so missing scopes mean no access rather than none to apply
        case 'app':
            return toKeys(principal.scopes);
        case 'user':
        case 'integration':
            return principal.scopes ? toKeys(principal.scopes) : 'unlimited';
        // A kind this doesn't know is allowed nothing, rather than left unscoped
        default: {
            // Fails the type check until a new kind is handled above
            const unhandled = principal;
            void unhandled;
            return NONE;
        }
    }
}
// Keyed on the principal object, which is frozen once per request
const memo = new WeakMap();
/** The keys the principal is granted and the keys its scopes allow. */
function capabilities(principal) {
    let result = memo.get(principal);
    if (!result) {
        result = Object.freeze({ granted: granted(principal), scopes: scopeLimit(principal) });
        memo.set(principal, result);
    }
    return result;
}
