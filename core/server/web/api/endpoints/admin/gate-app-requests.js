"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.gateAppRequests = void 0;
exports.createAppRequestGate = createAppRequestGate;
const app_contracts_1 = require("@tryghost/app-contracts");
const app_token_1 = require("../../../../auth/app-token");
const app_refusals_1 = require("../../../../auth/policy/app-refusals");
const authorize_1 = require("../../../../auth/policy/authorize");
const SCOPED_ROUTES = Object.entries(app_contracts_1.APP_ROUTES);
/**
 * The scope an app needs for a request: `null` for a route any app can call, and `undefined`
 * for a route no app can call.
 */
function scopeFor(request) {
    if ((0, app_contracts_1.isRoute)(request, ...app_contracts_1.UNSCOPED_APP_ROUTES)) {
        return null;
    }
    return SCOPED_ROUTES.find(([, routes]) => (0, app_contracts_1.isRoute)(request, ...routes))?.[0];
}
/**
 * The Admin API's gate for requests that carry an app token.
 *
 * Admin attaches an app token to every call an app makes. The gate refuses the request unless
 * its route is listed for apps in `APP_ROUTES` or `UNSCOPED_APP_ROUTES`, and the app was
 * approved for the scope the route is listed under.
 *
 * The gate runs before every route. A route that needs no sign-in, such as the sign-in route,
 * never sees an app's request, so the request can't count against the publisher's rate limits.
 * The API pipeline's permission check still runs after the gate.
 */
function createAppRequestGate({ authenticateAppToken }) {
    return function gateAppRequests(req, res, next) {
        if (!(0, app_token_1.appTokenOf)(req.headers.authorization)) {
            return next();
        }
        const scope = scopeFor({ method: req.method, pathname: req.path });
        if (scope === undefined || !authenticateAppToken) {
            return next((0, app_refusals_1.appNotAllowed)());
        }
        authenticateAppToken(req, res, (err) => {
            if (err || scope === null) {
                return next(err);
            }
            const { auth } = req;
            return next(auth?.kind === 'app' ? (0, authorize_1.scopeRefusal)(auth, scope) : (0, app_refusals_1.appNotAllowed)());
        });
    };
}
// Chosen once at load, as in `auth/authenticate.ts`
const isBetterAuth = require('../../../../auth').isBetterAuth;
exports.gateAppRequests = createAppRequestGate({
    authenticateAppToken: isBetterAuth ? (0, app_token_1.appTokenAuthentication)() : undefined,
});
