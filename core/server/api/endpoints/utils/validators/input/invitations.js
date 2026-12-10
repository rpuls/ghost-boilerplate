"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const validator_1 = __importDefault(require("@tryghost/validator"));
const debug_1 = __importDefault(require("@tryghost/debug"));
const tpl_1 = __importDefault(require("@tryghost/tpl"));
const errors_1 = __importDefault(require("@tryghost/errors"));
const debug = (0, debug_1.default)('api:endpoints:utils:validators:input:invitation');
const messages = {
    noNameProvided: 'No name provided.',
    noPasswordProvided: 'No password provided.',
    noTokenProvided: 'No token provided.',
    invalidEmailReceived: 'The server did not receive a valid email',
};
module.exports = {
    acceptInvitation(apiConfig, frame) {
        debug('acceptInvitation');
        const data = frame.data.invitation[0];
        if (!data.token) {
            return Promise.reject(new errors_1.default.ValidationError({ message: (0, tpl_1.default)(messages.noTokenProvided) }));
        }
        if (!data.password) {
            return Promise.reject(new errors_1.default.ValidationError({ message: (0, tpl_1.default)(messages.noPasswordProvided) }));
        }
        if (!data.name) {
            return Promise.reject(new errors_1.default.ValidationError({ message: (0, tpl_1.default)(messages.noNameProvided) }));
        }
    },
    isInvitation(apiConfig, frame) {
        debug('isInvitation');
        const email = frame.data.email;
        if (typeof email !== 'string' || !validator_1.default.isEmail(email)) {
            throw new errors_1.default.BadRequestError({
                message: (0, tpl_1.default)(messages.invalidEmailReceived),
            });
        }
    },
};
