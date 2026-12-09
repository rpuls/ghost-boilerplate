"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sortable = void 0;
exports.sortableIn = sortableIn;
const errors_1 = __importDefault(require("@tryghost/errors"));
const zod_1 = require("zod");
const sortable_1 = require("../data/schema/lib/sortable");
const schema_1 = __importDefault(require("../data/schema/schema"));
const count_1 = require("./db-types/count");
const ensure_transaction_1 = require("./ensure-transaction");
const Ids = zod_1.z.array(zod_1.z.string());
const Highest = zod_1.z.object({ highest: count_1.DbCount.nullable() }).optional();
/**
 * The sortable collection `definition` declares in `table`. Rows are identified by their `id`
 * column.
 */
function sortableCollection(table, definition) {
    const { column, within, tieBreak } = definition;
    /**
     * The condition that selects the collection's rows: `scope` once it is known to name the
     * collection's parent column and nothing else, with the column qualified by the table so it
     * stays unambiguous when the caller joins another table.
     */
    function rowsOf(scope) {
        const given = Object.keys(scope);
        const expected = within === undefined ? [] : [within];
        if (given.length !== expected.length || given.some((key) => !expected.includes(key))) {
            throw new errors_1.default.IncorrectUsageError({
                message: within === undefined
                    ? `The sortable collection in ${table} has no scope, but one was given.`
                    : `The sortable collection in ${table} is scoped by ${within}.`,
            });
        }
        return Object.fromEntries(Object.entries(scope).map(([parentColumn, parent]) => [`${table}.${parentColumn}`, parent]));
    }
    const id = `${table}.id`;
    // The id comes last, so rows that tie on every declared column still have one order.
    const orderedBy = [...new Set([column, ...tieBreak, 'id'])];
    return {
        inOrder(db, scope) {
            const query = db(table).where(rowsOf(scope));
            for (const orderColumn of orderedBy) {
                query.orderBy(`${table}.${orderColumn}`, 'asc');
            }
            return query;
        },
        async insert(db, scope, row) {
            const collection = rowsOf(scope);
            return (0, ensure_transaction_1.ensureTransaction)(db, async (trx) => {
                const last = await trx(table)
                    .where(collection)
                    .max({ highest: `${table}.${column}` })
                    .first();
                const highest = Highest.parse(last)?.highest ?? null;
                // The first row of a collection starts the order.
                const position = highest === null ? 0 : highest + 1;
                await trx(table).insert({ ...row, ...scope, [column]: position });
            });
        },
        async reorder(db, scope, orderedIds) {
            const collection = rowsOf(scope);
            return (0, ensure_transaction_1.ensureTransaction)(db, async (trx) => {
                // The rows are locked in id order, and written in that order below, so two reorders of
                // one collection at the same time take their locks in the same sequence and can't
                // deadlock with each other. That holds while no index contains the position column,
                // which the schema's unit test checks: MySQL would read through such an index and lock
                // the rows in position order.
                const existing = Ids.parse(await trx(table).where(collection).orderBy(id, 'asc').forUpdate().pluck(id));
                const positions = new Map(orderedIds.map((rowId, position) => [rowId, position]));
                const namesEveryRowOnce = positions.size === orderedIds.length &&
                    positions.size === existing.length &&
                    existing.every((rowId) => positions.has(rowId));
                if (!namesEveryRowOnce) {
                    throw new errors_1.default.ValidationError({
                        message: 'The order must include every item exactly once. Reload and try again.',
                    });
                }
                for (const rowId of existing) {
                    await trx(table)
                        .where({ ...collection, [id]: rowId })
                        .update({ [column]: positions.get(rowId) });
                }
            });
        },
    };
}
/**
 * A function that gives the sortable collection a table declares with `sortableBy`, for the
 * tables of `tables`. Ghost's own tables are `sortable`, below.
 */
function sortableIn(tables) {
    const declarations = tables;
    return function sortableFor(table) {
        const declaring = declarations[table];
        const definition = declaring['@@SORTABLE@@'];
        if (!definition) {
            throw new errors_1.default.IncorrectUsageError({
                message: `${table} declares no sortable collection.`,
            });
        }
        const problems = (0, sortable_1.sortableDeclarationProblems)(declaring);
        if (problems.length > 0) {
            throw new errors_1.default.IncorrectUsageError({
                message: `${table} declares a sortable collection that can't be used: ${problems.join('; ')}.`,
            });
        }
        return sortableCollection(table, definition);
    };
}
/**
 * The sortable collection `table` declares with `sortableBy` in the schema. The compiler checks
 * that the table declares one, the scope each operation is called with, and the row `insert`
 * is given.
 */
exports.sortable = sortableIn(schema_1.default);
