"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authorizeContentApi = authorizeContentApi;
exports.authorizeAdminApi = authorizeAdminApi;
const errors_1 = __importDefault(require("@tryghost/errors"));
const tpl_1 = __importDefault(require("@tryghost/tpl"));
const messages = {
    authorizationFailed: 'Authorization failed',
    missingContentMemberOrIntegration: 'Unable to determine the authenticated member or integration. Check the supplied Content API Key and ensure cookies are being passed through if member auth is failing.',
    missingAdminUserOrIntegration: 'Unable to determine the authenticated user or integration. Check that cookies are being passed through if using session authentication.',
};
function authorizeContentApi(req, res, next) {
    const hasApiKey = req.api_key && req.api_key.id;
    const hasMember = req.member;
    if (hasApiKey) {
        return next();
    }
    if (hasMember) {
        return next();
    }
    return next(new errors_1.default.NoPermissionError({
        message: (0, tpl_1.default)(messages.authorizationFailed),
        context: (0, tpl_1.default)(messages.missingContentMemberOrIntegration),
    }));
}
function authorizeAdminApi(req, res, next) {
    const hasUser = req.user && req.user.id;
    const hasApiKey = req.api_key && req.api_key.id;
    // Until scopes are enforced (PLA-639), an app needs a user to act for
    const isApp = req.auth?.kind === 'app';
    if (hasUser || (hasApiKey && !isApp)) {
        return next();
    }
    else {
        return next(new errors_1.default.NoPermissionError({
            message: (0, tpl_1.default)(messages.authorizationFailed),
            context: (0, tpl_1.default)(messages.missingAdminUserOrIntegration),
        }));
    }
}
