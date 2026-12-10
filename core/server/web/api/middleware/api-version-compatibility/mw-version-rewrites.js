"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.versionRewrites = void 0;
const url_utils_1 = __importDefault(require("../../../../../shared/url-utils"));
const legacy_api_path_match_1 = require("./legacy-api-path-match");
/**
 * If there is a version in the URL, and this is a valid API URL containing admin/content
 * Rewrite the URL and add the accept-version & deprecation headers
 */
const versionRewrites = (req, res, next) => {
    const { version: matchedVersion } = (0, legacy_api_path_match_1.legacyApiPathMatch)(req.url);
    // If we don't match a valid version, carry on
    if (!matchedVersion) {
        return next();
    }
    const versionlessUrl = req.url.replace(`${matchedVersion}/`, '');
    // Always send the explicit, numeric version in headers
    const version = matchedVersion === 'canary' ? 'v4' : matchedVersion;
    // Rewrite the url
    req.url = versionlessUrl;
    // Add the accept-version header so our internal systems will act as if it was set on the request
    req.headers['accept-version'] = req.headers['accept-version'] || `${version}.0`;
    res.header('Deprecation', `version="${version}"`);
    res.header('Link', `<${url_utils_1.default.urlJoin(url_utils_1.default.urlFor('admin', true), 'api', versionlessUrl)}>; rel="latest-version"`);
    next();
};
exports.versionRewrites = versionRewrites;
