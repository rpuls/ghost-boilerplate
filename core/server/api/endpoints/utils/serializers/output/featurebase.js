"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const debug_1 = __importDefault(require("@tryghost/debug"));
const debug = (0, debug_1.default)('api:endpoints:utils:serializers:output:featurebase');
module.exports = {
    all(data, apiConfig, frame) {
        debug('all');
        frame.response = {
            featurebase: data,
        };
    },
};
