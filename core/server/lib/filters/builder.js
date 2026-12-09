"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.eq = eq;
exports.ne = ne;
exports.in = inList;
exports.notIn = notIn;
exports.isNull = isNull;
exports.lt = lt;
exports.lte = lte;
exports.gt = gt;
exports.gte = gte;
exports.and = and;
exports.or = or;
exports.on = on;
const condition_1 = require("./condition");
function carried(value) {
    return value instanceof Date ? value.toISOString() : value;
}
function compare(key, operator, value) {
    return new condition_1.Condition({ [key]: { [operator]: value } });
}
function group(operator, first, rest) {
    if (rest.length === 0) {
        return first;
    }
    return new condition_1.Condition({ [operator]: [first, ...rest].map((condition) => condition.node) });
}
function eq(key, value) {
    return new condition_1.Condition({ [key]: carried(value) });
}
function ne(key, value) {
    return compare(key, '$ne', value === null ? null : carried(value));
}
function inList(key, values) {
    return compare(key, '$in', values.map(carried));
}
function notIn(key, values) {
    return compare(key, '$nin', values.map(carried));
}
function isNull(key) {
    return new condition_1.Condition({ [key]: null });
}
function lt(key, value) {
    return compare(key, '$lt', carried(value));
}
function lte(key, value) {
    return compare(key, '$lte', carried(value));
}
function gt(key, value) {
    return compare(key, '$gt', carried(value));
}
function gte(key, value) {
    return compare(key, '$gte', carried(value));
}
function and(first, ...rest) {
    return group('$and', first, rest);
}
function or(first, ...rest) {
    return group('$or', first, rest);
}
function on(_table) {
    return { eq, ne, in: inList, notIn, isNull, lt, lte, gt, gte, and, or };
}
