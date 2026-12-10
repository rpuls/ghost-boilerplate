"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const debug_1 = __importDefault(require("@tryghost/debug"));
const debug = (0, debug_1.default)('api:endpoints:utils:serializers:output:slugs');
module.exports = {
    all(slug, apiConfig, frame) {
        debug('all');
        frame.response = {
            slugs: [{ slug }],
        };
    },
};
