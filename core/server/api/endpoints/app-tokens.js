"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const errors_1 = __importDefault(require("@tryghost/errors"));
const zod_1 = require("zod");
const app_installations_1 = __importDefault(require("../../services/app-installations"));
/** A token is for the revision the app session started with. */
const SessionRevision = zod_1.z.object({ revision: zod_1.z.number().int().nonnegative() });
const controller = {
    docName: 'app_tokens',
    // Admin renews an app session's token before it expires. Each call issues a new token;
    // nothing about the session is stored, and nothing is fetched from the app. Same permission
    // as starting a session.
    add: {
        statusCode: 201,
        headers: { cacheInvalidate: false },
        options: ['id'],
        validation: { options: { id: { required: true } } },
        permissions: { docName: 'app_installations', method: 'read' },
        query(frame) {
            // The framework refuses a body without a non-empty `app_tokens` array before this runs
            const parsed = SessionRevision.safeParse(frame.data.app_tokens[0]);
            if (!parsed.success) {
                throw new errors_1.default.ValidationError({
                    message: 'Expected the revision the session started with.',
                });
            }
            return app_installations_1.default.service.createToken(frame.options.id, parsed.data.revision, frame.options.context.principal ?? null);
        },
    },
};
module.exports = controller;
