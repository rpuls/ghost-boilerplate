"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.matchPermalinkParams = matchPermalinkParams;
const path_match_1 = __importDefault(require("path-match"));
const routeMatch = (0, path_match_1.default)();
const PARAM = /:([A-Za-z_]\w*)(?:\([^)]*\))?[+*?]?/g;
const BARE_PARAM = /:([A-Za-z_]\w*)(?![\w(])/g;
function constrainHyphenatedPermalinkParams(permalinks) {
    // Hyphen-separated params need explicit bounds so earlier params do not
    // consume hyphenated values that belong to later params.
    return permalinks
        .split('/')
        .map((segment) => {
        if (!segment.includes('-')) {
            return segment;
        }
        const params = [...segment.matchAll(PARAM)];
        if (params.length < 2) {
            return segment;
        }
        return segment.replace(BARE_PARAM, (match, ...args) => {
            const offset = args[args.length - 2];
            const index = params.findIndex((param) => param.index === offset);
            const isLastParamInSegment = index === params.length - 1;
            return `${match}${isLastParamInSegment ? '([^/]+)' : '([^-/]+)'}`;
        });
    })
        .join('/');
}
function matchPermalinkParams(permalinks, targetPath) {
    const matchFunc = routeMatch(constrainHyphenatedPermalinkParams(permalinks));
    return matchFunc(targetPath);
}
