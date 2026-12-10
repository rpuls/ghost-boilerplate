"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticateContentApiKey = void 0;
const errors_1 = __importDefault(require("@tryghost/errors"));
const tpl_1 = __importDefault(require("@tryghost/tpl"));
const limits_1 = require("../../../composition/limits");
const models = require('../../models');
const messages = {
    invalidRequest: 'Invalid Request',
    unknownContentApiKey: 'Unknown Content API Key',
    invalidApiKeyType: 'Invalid API Key type',
};
const authenticateContentApiKey = async function authenticateContentApiKey(req, res, next) {
    // allow fallthrough to other auth methods or final ensureAuthenticated check
    if (!req.query || !req.query.key) {
        return next();
    }
    if (req.query.key.constructor === Array) {
        return next(new errors_1.default.BadRequestError({
            message: (0, tpl_1.default)(messages.invalidRequest),
            code: 'INVALID_REQUEST',
        }));
    }
    const key = req.query.key;
    try {
        const apiKey = await models.ApiKey.findOne({ secret: key }, { withRelated: ['integration'] });
        if (!apiKey) {
            return next(new errors_1.default.UnauthorizedError({
                message: (0, tpl_1.default)(messages.unknownContentApiKey),
                code: 'UNKNOWN_CONTENT_API_KEY',
            }));
        }
        if (apiKey.get('type') !== 'content') {
            return next(new errors_1.default.UnauthorizedError({
                message: (0, tpl_1.default)(messages.invalidApiKeyType),
                code: 'INVALID_API_KEY_TYPE',
            }));
        }
        // CASE: blocking all non-internal: "custom" and "builtin" integration requests when the limit is reached
        if ((0, limits_1.getLimitService)().isLimited('customIntegrations') &&
            apiKey.relations.integration &&
            !['internal', 'core'].includes(apiKey.relations.integration.get('type'))) {
            // NOTE: using "checkWouldGoOverLimit" instead of "checkIsOverLimit" here because flag limits don't have
            //       a concept of measuring if the limit has been surpassed
            await (0, limits_1.getLimitService)().errorIfWouldGoOverLimit('customIntegrations');
        }
        // authenticated OK, store the api key on the request for later checks and logging
        req.api_key = apiKey;
        next();
    }
    catch (err) {
        if (err instanceof errors_1.default.HostLimitError) {
            next(err);
        }
        else {
            next(new errors_1.default.InternalServerError({ err: err }));
        }
    }
};
exports.authenticateContentApiKey = authenticateContentApiKey;
