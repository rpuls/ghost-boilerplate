"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const debug_1 = __importDefault(require("@tryghost/debug"));
const debug = (0, debug_1.default)('api:endpoints:utils:serializers:output:notifications');
module.exports = {
    all(response, apiConfig, frame) {
        debug('all');
        if (!response) {
            return;
        }
        if (!response || !response.length) {
            frame.response = {
                notifications: [],
            };
            return;
        }
        response.forEach((notification) => {
            delete notification.seen;
            delete notification.seenBy;
            delete notification.addedAt;
            delete notification.createdAtVersion;
        });
        frame.response = {
            notifications: response,
        };
    },
};
