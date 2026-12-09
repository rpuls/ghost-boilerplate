"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BODY_SIZE_LIMIT = void 0;
exports.betterAuthRouter = betterAuthRouter;
const express_1 = require("express");
const node_1 = require("better-auth/node");
const errors_1 = __importDefault(require("@tryghost/errors"));
const client_ip_1 = require("../../../../auth/better-auth/client-ip");
const express = require('../../../../../shared/express');
// Native routes carry credentials, tokens and WebAuthn assertions, all a few KB
exports.BODY_SIZE_LIMIT = 64 * 1024;
/**
 * Better Auth's Node handler reads the body with no size limit, so read it
 * here first. better-call takes the string from `req.body` once the stream is
 * consumed, unchanged whatever its content type.
 */
function readBody(limit) {
    const parse = (0, express_1.text)({ type: () => true, limit });
    return function readBetterAuthBody(req, res, next) {
        parse(req, res, (err) => {
            if (err?.type === 'entity.too.large') {
                return next(new errors_1.default.RequestEntityTooLargeError({ message: 'Request body is too large.' }));
            }
            // An empty string would reach Better Auth as an empty JSON body, which fails to parse
            if (req.body === '') {
                req.body = undefined;
            }
            next(err);
        });
    };
}
/** Serves Better Auth's native routes under `/auth/*`, which Better Auth rate limits itself. */
function betterAuthRouter(auth) {
    const router = express.Router('admin api better auth');
    router.all('/auth/*', client_ip_1.setClientIPHeader, readBody(exports.BODY_SIZE_LIMIT), (0, node_1.toNodeHandler)(auth));
    return router;
}
