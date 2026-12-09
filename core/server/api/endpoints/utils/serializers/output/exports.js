"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const debug_1 = __importDefault(require("@tryghost/debug"));
const stream_zip_response_1 = require("./stream-zip-response");
const debug = (0, debug_1.default)('api:endpoints:utils:serializers:output:exports');
module.exports = {
    download(data, apiConfig, frame) {
        debug('download');
        frame.response = (0, stream_zip_response_1.createZipStreamResponse)({
            source: data.archive,
            filename: data.filename,
        });
    },
};
