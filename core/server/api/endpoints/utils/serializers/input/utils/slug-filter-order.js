"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const filters_1 = require("../../../../../../lib/filters");
function listedSlugs(filter) {
    for (const { key, value, negated } of (0, filters_1.statementsOf)(filter)) {
        if (!negated && key.endsWith('slug') && (0, filters_1.isParsedFilter)(value) && Array.isArray(value.$in)) {
            return value.$in.map(String);
        }
    }
    return undefined;
}
function slugFilterOrder(table, filter) {
    const orderSlugs = listedSlugs(filter);
    if (!orderSlugs) {
        return undefined;
    }
    return {
        sql: `CASE ${orderSlugs.map(() => `WHEN \`${table}\`.\`slug\` = ? THEN ?`).join(' ')} END ASC`,
        bindings: orderSlugs.flatMap((slug, index) => [slug, index]),
    };
}
module.exports = slugFilterOrder;
