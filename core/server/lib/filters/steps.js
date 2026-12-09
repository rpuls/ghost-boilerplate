"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WITHHELD_FIELDS = void 0;
exports.listOf = listOf;
exports.refine = refine;
exports.narrow = narrow;
exports.defaultUnless = defaultUnless;
exports.drop = drop;
exports.alias = alias;
exports.only = only;
exports.never = never;
exports.aliasWith = aliasWith;
exports.enforce = enforce;
exports.defaultTo = defaultTo;
const errors_1 = __importDefault(require("@tryghost/errors"));
const mongo_utils_1 = require("@tryghost/mongo-utils");
const condition_1 = require("./condition");
const nql_utils_1 = require("./nql-utils");
const parse_1 = require("./parse");
const read_1 = require("./read");
function listOf(oneOrMany) {
    return typeof oneOrMany === 'function' ? [oneOrMany] : oneOrMany;
}
function refine(condition, steps, context = {}) {
    const start = condition ? structuredClone(condition.node) : {};
    const refined = listOf(steps).reduce((filter, step) => step(filter, context), start);
    return (0, read_1.statementsIn)(refined).length > 0 ? new condition_1.Condition(refined) : undefined;
}
function narrow(condition) {
    return (filter) => (0, read_1.statementsIn)(filter).length > 0 ? { $and: [filter, condition.node] } : condition.node;
}
function defaultUnless(names, condition) {
    const fallback = narrow(condition);
    return (filter, context) => (0, read_1.statementsIn)(filter).some(({ key }) => names(key)) ? filter : fallback(filter, context);
}
function drop(rejects) {
    return (filter) => {
        const kept = (0, mongo_utils_1.rejectStatements)(filter, rejects);
        return (0, parse_1.isParsedFilter)(kept) ? kept : {};
    };
}
function alias(renames) {
    const expansions = Object.entries(renames).map(([key, replacement]) => ({ key, replacement }));
    return (filter) => (0, mongo_utils_1.expandFilters)(filter, expansions);
}
function rejectKeys(filter, rejects) {
    const rejected = (0, read_1.statementsIn)(filter).find(({ key }) => rejects(key))?.key;
    if (rejected !== undefined) {
        throw (0, parse_1.unreadableFilter)('FILTER_KEY_REFUSED', new errors_1.default.BadRequestError({ context: `Filtering by ${rejected} is not allowed.` }));
    }
    return filter;
}
function only(keys) {
    const allowed = new Set(keys);
    return (filter) => rejectKeys(filter, (key) => !allowed.has(key));
}
function never(keys) {
    const forbidden = new Set([...keys].map((key) => key.toLowerCase()));
    return (filter) => rejectKeys(filter, (key) => key
        .toLowerCase()
        .split('.')
        .some((segment) => forbidden.has(segment)));
}
function aliasWith({ key, replacement, condition }) {
    const expansions = [{ key, replacement, expansion: (0, parse_1.parseFilter)(condition) }];
    const expandsKey = (name) => name === key;
    return (filter) => (0, mongo_utils_1.expandFilters)((0, nql_utils_1.expandAllFilters)(filter, expandsKey), expansions);
}
function conditionFor(condition, context) {
    return (condition instanceof condition_1.Condition ? condition : condition(context))?.node;
}
function enforce(condition) {
    return (filter, context) => {
        const enforced = conditionFor(condition, context);
        return enforced ? (0, mongo_utils_1.mergeFilters)(enforced, filter) : filter;
    };
}
function defaultTo(condition) {
    return (filter, context) => {
        const fallback = conditionFor(condition, context);
        return fallback ? (0, mongo_utils_1.mergeFilters)(filter, fallback) : filter;
    };
}
exports.WITHHELD_FIELDS = ['password', 'token', 'gift_link_token', 'secret'];
