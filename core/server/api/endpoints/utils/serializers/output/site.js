"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const lodash_1 = __importDefault(require("lodash"));
const debug_1 = __importDefault(require("@tryghost/debug"));
const debug = (0, debug_1.default)('api:endpoints:utils:serializers:output:site');
module.exports = {
    read(data, apiConfig, frame) {
        debug('read');
        frame.response = {
            site: lodash_1.default.pick(data, [
                'title',
                'description',
                'logo',
                'icon',
                'cover_image',
                'accent_color',
                'locale',
                'timezone',
                'url',
                'version',
                'allow_external_signup',
                'sentry_dsn',
                'sentry_env',
                'site_uuid',
            ]),
        };
    },
};
