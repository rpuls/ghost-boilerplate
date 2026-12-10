"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.statementsIn = statementsIn;
exports.statementsOf = statementsOf;
const parse_1 = require("./parse");
const GROUPS = new Set(['$and', '$or', '$nor']);
function statementsIn(filter, negated = false) {
    return Object.entries(filter).flatMap(([key, value]) => {
        if (!GROUPS.has(key)) {
            return [{ key, value, negated }];
        }
        const children = Array.isArray(value) ? value : [value];
        return children
            .filter(parse_1.isParsedFilter)
            .flatMap((child) => statementsIn(child, negated || key === '$nor'));
    });
}
function statementsOf(condition) {
    return condition ? statementsIn(condition.node) : [];
}
