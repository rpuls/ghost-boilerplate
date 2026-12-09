"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = __importDefault(require("../../../../../../shared/config"));
const url_utils_1 = __importDefault(require("../../../../../../shared/url-utils"));
function getURL(urlPath) {
    const media = new RegExp('^' + config_1.default.getSubdir() + '/' + url_utils_1.default.STATIC_FILES_URL_PREFIX);
    const absolute = media.test(urlPath) ? true : false;
    if (absolute) {
        // Remove the sub-directory from the URL because ghostConfig will add it back.
        urlPath = urlPath.replace(new RegExp('^' + config_1.default.getSubdir()), '');
        const baseUrl = config_1.default.getSiteUrl().replace(/\/$/, '');
        urlPath = baseUrl + urlPath;
    }
    return urlPath;
}
module.exports = {
    upload({ filePath }, apiConfig, frame) {
        return (frame.response = {
            files: [
                {
                    url: getURL(filePath),
                    ref: frame.data.ref || null,
                },
            ],
        });
    },
};
