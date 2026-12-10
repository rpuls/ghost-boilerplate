"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const validator_1 = __importDefault(require("@tryghost/validator"));
const debug_1 = __importDefault(require("@tryghost/debug"));
const tpl_1 = __importDefault(require("@tryghost/tpl"));
const errors_1 = __importDefault(require("@tryghost/errors"));
const debug = (0, debug_1.default)('api:endpoints:utils:validators:input:passwordreset');
const messages = {
    newPasswordsDoNotMatch: 'Your new passwords do not match',
    invalidEmailReceived: 'The server did not receive a valid email',
};
module.exports = {
    resetPassword(apiConfig, frame) {
        debug('resetPassword');
        const data = frame.data.password_reset[0];
        if (data.newPassword !== data.ne2Password) {
            return Promise.reject(new errors_1.default.ValidationError({
                message: (0, tpl_1.default)(messages.newPasswordsDoNotMatch),
            }));
        }
    },
    generateResetToken(apiConfig, frame) {
        debug('generateResetToken');
        const email = frame.data.password_reset?.[0]?.email;
        if (typeof email !== 'string' || !validator_1.default.isEmail(email)) {
            throw new errors_1.default.BadRequestError({
                message: (0, tpl_1.default)(messages.invalidEmailReceived),
            });
        }
    },
};
