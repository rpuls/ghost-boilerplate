"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.FINER_SCOPES = void 0;
exports.isFinerScope = isFinerScope;
exports.finerScopesOf = finerScopesOf;
exports.scopesNeeded = scopesNeeded;
exports.missingScope = missingScope;
const errors_1 = __importDefault(require("@tryghost/errors"));
/**
 * The finer scopes. A finer scope splits an extra capability out of a permission.
 *
 * Only scoped principals, such as apps, need finer scopes. Roles hold permissions only, so staff
 * and unscoped integrations need just the route's permission.
 *
 * A finer scope has no base permission of its own. Each route names its permission and its
 * finer scope side by side, in `permissions.finerScope`.
 */
exports.FINER_SCOPES = Object.freeze([
    // How each post performed, and its feedback. Used with `post:read`, for one post or a batch.
    'post:read_stats',
    // The posts CSV export. Used with `post:browse`.
    'post:export',
    // Deleting every post or page a filter matches. Used with `post:destroy`.
    'post:bulk_destroy',
]);
function isFinerScope(key) {
    return exports.FINER_SCOPES.includes(key);
}
/** The finer scopes of an object type, which its `type:*` scope also covers. */
function finerScopesOf(objectType) {
    return exports.FINER_SCOPES.filter((key) => key.split(':')[0] === objectType);
}
/**
 * The keys a scoped principal needs for an action: the route's finer scope, if it has one, then
 * the action's own key. Throws if the route names a finer scope that doesn't exist, so a typo
 * fails loudly.
 */
function scopesNeeded(key, finerScope) {
    if (finerScope === undefined) {
        return [key];
    }
    if (!isFinerScope(finerScope)) {
        throw new errors_1.default.IncorrectUsageError({ message: `${finerScope} is not a finer scope` });
    }
    return [finerScope, key];
}
/** The first of the keys the scopes lack, or `undefined` when they allow every one. */
function missingScope(scopes, keys) {
    if (scopes === 'unlimited') {
        return undefined;
    }
    return keys.find((needed) => !scopes.has(needed));
}
