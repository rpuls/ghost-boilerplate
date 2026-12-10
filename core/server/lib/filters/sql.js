"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.forSql = forSql;
exports.querySQL = querySQL;
const mongo_knex_1 = __importDefault(require("@tryghost/mongo-knex"));
const mongo_utils_1 = require("@tryghost/mongo-utils");
const nql_utils_1 = require("./nql-utils");
const parse_1 = require("./parse");
/** Expands the `$all` of every key. */
const everyKey = () => true;
/**
 * `filter` in the form SQL is compiled from, in the order `@tryghost/nql` prepares a filter: empty
 * groups are dropped, several `$ne` statements on one key in an `$and` become one `$nin`, and
 * `$all` becomes an `$and` of equality statements, one per value. `filter` itself is left as it
 * is, because combining `$ne` statements changes a filter in place.
 */
function forSql(filter) {
    return (0, nql_utils_1.expandAllFilters)((0, nql_utils_1.combineNeFilters)((0, mongo_utils_1.mergeFilters)(structuredClone(filter))), everyKey);
}
/**
 * Adds `filter`'s conditions to `qb`'s WHERE clause, with its relation keys joined onto `qb`'s
 * tables by `tables`. Throws `unreadableFilter` when the filter uses an operator or key that can't
 * be compiled.
 */
function querySQL(qb, filter, tables) {
    try {
        (0, mongo_knex_1.default)(qb, filter, { relations: tables.relations });
    }
    catch (err) {
        throw (0, parse_1.unreadableFilter)('FILTER_UNSUPPORTED', err);
    }
}
