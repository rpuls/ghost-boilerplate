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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const resolve_principal_1 = require("./resolve-principal");
const session_1 = __importDefault(require("./session"));
const app_token_1 = require("./app-token");
const staff_users_1 = require("./staff-users");
const api_key_1 = __importDefault(require("./api-key"));
const members = __importStar(require("./members"));
const better_auth_1 = require("../../composition/better-auth");
// Its Req type requires req.session, but the session service loads it itself
const sessionAuthenticate = session_1.default.authenticate;
// Each chain sets req.auth from what its key and session middleware resolved
const legacy = {
    authenticateAdminApi: [
        api_key_1.default.admin.authenticate,
        (0, resolve_principal_1.unlessKeyed)(sessionAuthenticate),
        resolve_principal_1.legacyAdminApi,
    ],
    authenticateAdminApiWithUrl: [api_key_1.default.admin.authenticateWithUrl, (0, resolve_principal_1.fromApiKey)('admin_api_key')],
    authenticateContentApi: [
        api_key_1.default.content.authenticateContentApiKey,
        (0, resolve_principal_1.fromApiKey)('content_api_key'),
        members.authenticateMembersToken,
    ],
};
// Under auth:engine better-auth the key middleware still verifies keys, then
// resolvePrincipal sets req.auth and replaces the legacy session lookup
function createBetterAuth() {
    // Better Auth loads only under its engine
    const { fromNodeHeaders } = require('better-auth/node');
    const urlUtils = require('../../shared/url-utils').default;
    const resolver = (0, resolve_principal_1.createPrincipalResolver)({
        getSession(headers) {
            // Read per call: this module can load before boot registers the instance
            return (0, better_auth_1.getBetterAuth)().api.getSession({ headers: fromNodeHeaders(headers) });
        },
        getOriginOfRequest: session_1.default.getOriginOfRequest,
        getAdminOrigin: () => urlUtils.getAdminOrigin(),
        findActiveUser: staff_users_1.findActiveStaffUser,
    });
    return {
        // `gateAppRequests` authenticates an app's token before any route runs, so the key check
        // and the staff session skip an app's request
        authenticateAdminApi: [
            (0, app_token_1.unlessAppToken)(api_key_1.default.admin.authenticate),
            (0, app_token_1.unlessAppToken)(resolver.adminApi),
        ],
        authenticateAdminApiWithUrl: [api_key_1.default.admin.authenticateWithUrl, resolver.adminApiWithUrl],
        authenticateContentApi: [
            api_key_1.default.content.authenticateContentApiKey,
            resolver.contentApi,
            members.authenticateMembersToken,
        ],
    };
}
// Chosen once at load, like the handler mount in the Admin API app
const authenticate = require('./index').isBetterAuth ? createBetterAuth() : legacy;
exports.default = authenticate;
