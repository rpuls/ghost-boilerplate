"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.legacyApiPathMatch = legacyApiPathMatch;
const basePath = 'ghost/api';
const API_ROUTE = /^\/(?:(v2|v3|v4|canary)\/)?(admin|content)\//i;
function legacyApiPathMatch(url) {
    let urlToMatch = url;
    if (url.includes(basePath)) {
        urlToMatch = url.split(basePath)[1];
    }
    if (!urlToMatch.endsWith('/')) {
        urlToMatch += '/';
    }
    const match = API_ROUTE.exec(urlToMatch);
    return { version: match?.[1] ?? null, api: match?.[2] };
}
