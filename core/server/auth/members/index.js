"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticateMembersToken = authenticateMembersToken;
const express_jwt_1 = require("express-jwt");
const errors_1 = require("@tryghost/errors");
const members_1 = __importDefault(require("../../services/members"));
const config_1 = __importDefault(require("../../../shared/config"));
let UNO_MEMBERINO;
async function createMiddleware() {
    const { protocol, host } = new URL(config_1.default.get('url'));
    const siteOrigin = `${protocol}//${host}`;
    const membersConfig = await members_1.default.api.getPublicConfig();
    return (0, express_jwt_1.expressjwt)({
        credentialsRequired: false,
        requestProperty: 'member',
        audience: siteOrigin,
        issuer: membersConfig.issuer,
        algorithms: ['RS512'],
        secret: (req, token) => membersConfig.getVerificationKey(token?.header.kid),
        getToken(req) {
            const authorization = req.get('authorization');
            if (!authorization) {
                // express-jwt treats any falsy token as none
                return undefined;
            }
            const [scheme, credentials] = authorization.split(/\s+/);
            if (scheme !== 'GhostMembers') {
                return undefined;
            }
            return credentials;
        },
    });
}
async function authenticateMembersToken(req, res, next) {
    if (!UNO_MEMBERINO) {
        UNO_MEMBERINO = await createMiddleware();
    }
    try {
        const middleware = UNO_MEMBERINO;
        middleware(req, res, function (err, ...rest) {
            if (err && err.name === 'UnauthorizedError') {
                return next(new errors_1.UnauthorizedError({ err: err }), ...rest);
            }
            return next(err, ...rest);
        });
    }
    catch (err) {
        next(err);
    }
}
