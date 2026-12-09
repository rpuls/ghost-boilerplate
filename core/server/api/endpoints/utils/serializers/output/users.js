"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const debug_1 = __importDefault(require("@tryghost/debug"));
const tpl_1 = __importDefault(require("@tryghost/tpl"));
const debug = (0, debug_1.default)('api:endpoints:utils:serializers:output:users');
const messages = {
    pwdChangedSuccessfully: 'Password changed successfully.',
};
module.exports = {
    changePassword(models, apiConfig, frame) {
        debug('changePassword');
        frame.response = {
            password: [{ message: (0, tpl_1.default)(messages.pwdChangedSuccessfully) }],
        };
    },
    transferOwnership(models, apiConfig, frame) {
        debug('transferOwnership');
        frame.response = {
            users: models.map((model) => model.toJSON(frame.options)),
        };
    },
    readStaffToken(model, apiConfig, frame) {
        debug('readStaffToken');
        frame.response = {
            apiKey: model.toJSON(frame.options),
        };
    },
    regenerateStaffToken(model, apiConfig, frame) {
        debug('regenerateStaffToken');
        frame.response = {
            apiKey: model.toJSON(frame.options),
        };
    },
};
