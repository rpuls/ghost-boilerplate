"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.appNotAllowed = appNotAllowed;
exports.appScopeRequired = appScopeRequired;
exports.appOutOfScope = appOutOfScope;
const app_contracts_1 = require("@tryghost/app-contracts");
const errors_1 = __importDefault(require("@tryghost/errors"));
// Ghost's refusals of an app's call for a reason that is the app's, not the staff user's. Each is
// a 403 with a code of its own, so an app's developer can tell it from Ghost's other refusals,
// and it can be found in the logs. A refusal because of the staff user's role is Ghost's generic
// one, without a code.
/** `APP_NOT_ALLOWED`: no app may call the endpoint, whatever its scopes. */
function appNotAllowed() {
    return new errors_1.default.NoPermissionError({
        message: 'Apps are not allowed to access this endpoint',
        code: 'APP_NOT_ALLOWED',
    });
}
/** `APP_SCOPE_REQUIRED`: the app wasn't approved for the scope a permission check needs. */
function appScopeRequired(permissionKey) {
    return new errors_1.default.NoPermissionError({
        message: `This app was not approved for the ${permissionKey} scope`,
        code: 'APP_SCOPE_REQUIRED',
    });
}
/**
 * The refusal of an app whose scopes don't allow `permissionKey`: `APP_SCOPE_REQUIRED` when the
 * key is a scope an app can be approved for, and `APP_NOT_ALLOWED` when it isn't, as no approval
 * can grant it.
 */
function appOutOfScope(permissionKey) {
    return (0, app_contracts_1.isAppPermissionKey)(permissionKey) ? appScopeRequired(permissionKey) : appNotAllowed();
}
