"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.isParsedFilter = isParsedFilter;
exports.unreadableFilter = unreadableFilter;
exports.parseFilter = parseFilter;
const errors_1 = __importDefault(require("@tryghost/errors"));
const nql_lang_1 = require("@tryghost/nql-lang");
const errify_1 = require("../../../shared/errify");
const rejections_1 = require("./rejections");
/** Whether `value` is a parsed filter: an object, rather than a list or a single value. */
function isParsedFilter(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
/**
 * The error a filter fails with when it can't be read or turned into a query, keeping the cause's
 * context and help.
 */
function unreadableFilter(code, cause) {
    return (0, rejections_1.filterError)(errors_1.default.BadRequestError, {
        code,
        message: 'Error parsing filter',
        err: (0, errify_1.errify)(cause),
    });
}
/**
 * Parses filter text into the filter it describes, exactly as written: no condition is merged,
 * combined or renamed. Throws `unreadableFilter` when the text doesn't parse.
 */
function parseFilter(text) {
    try {
        return (0, nql_lang_1.parse)(text);
    }
    catch (err) {
        throw unreadableFilter('FILTER_SYNTAX', err);
    }
}
