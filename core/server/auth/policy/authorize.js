"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.noPermission = noPermission;
exports.outOfScope = outOfScope;
exports.scopeRefusal = scopeRefusal;
exports.authorize = authorize;
const errors_1 = __importDefault(require("@tryghost/errors"));
const tpl_1 = __importDefault(require("@tryghost/tpl"));
const app_refusals_1 = require("./app-refusals");
const capabilities_1 = require("./capabilities");
const rules_1 = require("./rules");
const scopes_1 = require("./scopes");
const messages = {
    noPermissionToAction: 'You do not have permission to perform this action',
};
function noPermission() {
    return new errors_1.default.NoPermissionError({ message: (0, tpl_1.default)(messages.noPermissionToAction) });
}
/**
 * The refusal of a key the principal's scopes don't allow. An app gets one of the refusals in
 * `app-refusals.ts`, with a code of its own. Any other principal gets the generic refusal.
 */
function outOfScope(principal, key) {
    return principal.kind === 'app' ? (0, app_refusals_1.appOutOfScope)(key) : noPermission();
}
/**
 * The refusal of a principal whose scopes don't allow `key`, or the route's finer scope when it
 * has one, naming the first it lacks. `undefined` when the scopes allow both. The permission
 * stage, the permission hooks and the gate on app requests all use it, so they refuse alike.
 */
function scopeRefusal(principal, key, finerScope) {
    const missing = (0, scopes_1.missingScope)((0, capabilities_1.capabilities)(principal).scopes, (0, scopes_1.scopesNeeded)(key, finerScope));
    return missing === undefined ? undefined : outOfScope(principal, missing);
}
/**
 * Resolves when the principal may take the action, and throws otherwise. A
 * row rule for the type decides, and can narrow or widen the grant, but is
 * only reached when the scopes allow the key and the route's finer scope, if
 * any. Roles hold no finer scopes, so the grant is checked for the key alone.
 */
async function authorize(principal, action, objectType, { resource, attrs = {}, finerScope } = {}) {
    if (principal.kind === 'internal') {
        return {};
    }
    const { granted } = (0, capabilities_1.capabilities)(principal);
    const key = (0, capabilities_1.capabilityKey)(objectType, action);
    const refusal = scopeRefusal(principal, key, finerScope);
    if (refusal) {
        throw refusal;
    }
    if (Object.hasOwn(rules_1.rowRules, objectType)) {
        return rules_1.rowRules[objectType]({ principal, action, granted: granted.has(key), resource, attrs });
    }
    if (!granted.has(key)) {
        throw noPermission();
    }
    return {};
}
