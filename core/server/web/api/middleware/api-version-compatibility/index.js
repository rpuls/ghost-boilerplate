"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.legacyApiPathMatch = exports.versionRewrites = exports.contentVersion = void 0;
const version_1 = __importDefault(require("@tryghost/version"));
/**
 * Set Content-Version on the response, and add 'Accept-Version' to VARY as
 * it effects response caching
 */
const contentVersion = (req, res, next) => {
    res.header('Content-Version', `v${version_1.default.safe}`);
    res.vary('Accept-Version');
    next();
};
exports.contentVersion = contentVersion;
var mw_version_rewrites_1 = require("./mw-version-rewrites");
Object.defineProperty(exports, "versionRewrites", { enumerable: true, get: function () { return mw_version_rewrites_1.versionRewrites; } });
var legacy_api_path_match_1 = require("./legacy-api-path-match");
Object.defineProperty(exports, "legacyApiPathMatch", { enumerable: true, get: function () { return legacy_api_path_match_1.legacyApiPathMatch; } });
