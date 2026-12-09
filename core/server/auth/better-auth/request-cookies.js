"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.duplicateOutcome = exports.cookieHeaders = void 0;
exports.cookiePairs = cookiePairs;
exports.decodeCookieValue = decodeCookieValue;
/** The Cookie header's pairs in wire form, duplicates and all, unlike parseCookies */
function cookiePairs(header) {
    return (header ?? '')
        .split(';')
        .map((pair) => pair.trim())
        .filter(Boolean)
        .map((pair) => {
        const eq = pair.indexOf('=');
        return {
            pair,
            name: (eq === -1 ? pair : pair.slice(0, eq)).trim(),
            value: eq === -1 ? '' : pair.slice(eq + 1).trim(),
        };
    });
}
/** A pair's value as parseCookies reads it */
function decodeCookieValue(value) {
    const unquoted = value.startsWith('"') ? value.slice(1, -1) : value;
    try {
        return decodeURIComponent(unquoted);
    }
    catch {
        return unquoted;
    }
}
/** Headers carrying only these pairs, in wire form: parseCookies decodes values, which Headers can reject */
const cookieHeaders = (pairs) => new Headers({ cookie: pairs.map(({ pair }) => pair).join('; ') });
exports.cookieHeaders = cookieHeaders;
/** Outcome of choosing between copies of one cookie name, for the log line */
const duplicateOutcome = (valid) => valid === 1 ? 'one valid' : valid === 0 ? 'none valid' : 'several valid';
exports.duplicateOutcome = duplicateOutcome;
