"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ANY_STATUS = exports.ACTIVE_ONLY = exports.knexify = void 0;
exports.fieldSource = fieldSource;
exports.fieldReference = fieldReference;
exports.onField = onField;
exports.inFieldOrder = inFieldOrder;
const unreachable_1 = require("../../../lib/unreachable");
const mongo_knex_1 = __importDefault(require("@tryghost/mongo-knex"));
exports.knexify = mongo_knex_1.default;
const zod_1 = require("zod");
const schema_1 = __importDefault(require("../../../data/schema/schema"));
const schema_2 = require("./schema");
/**
 * The columns a field is read with, besides its status, which reads as its namespace allows.
 * Every column of the row is named, so a column added to it doesn't compile until it is added
 * here too.
 */
const COLUMNS_BESIDE_STATUS = Object.keys({
    id: true,
    namespace: true,
    key: true,
    name: true,
    type: true,
    settings: true,
    member_access: true,
    sort_order: true,
    created_at: true,
    updated_at: true,
});
// Nothing in the database keeps an archived or hidden field out of a read: no
// constraint stops a value row referencing one. Both filters are therefore applied in
// code, and a query that forgets either is a silent bug.
/**
 * Narrows a read of the fields to the ones `grants` reach: in each namespace someone owns, by its
 * owner's grant, and in every other namespace by the grant for those.
 */
function readableBy(query, fieldsName, grants) {
    const namespaceColumn = `${fieldsName}.namespace`;
    const owned = grants.owned.map(({ namespace }) => namespace);
    const reached = [
        ...grants.owned.map(({ namespace, grant }) => (where) => narrowTo(where.where(namespaceColumn, namespace), fieldsName, grant)),
        (where) => narrowTo(where.whereNotIn(namespaceColumn, owned), fieldsName, grants.unowned),
    ];
    query.where((anyNamespace) => {
        for (const narrow of reached) {
            anyNamespace.orWhere(narrow);
        }
    });
    return query;
}
/** Narrows a read already scoped to some namespaces to the fields `grant` reaches in them. */
function narrowTo(where, fieldsName, grant) {
    switch (grant.fields) {
        case 'all':
            return;
        case 'none':
            // An empty `IN` matches nothing.
            where.whereIn(`${fieldsName}.namespace`, []);
            return;
        case 'by stored level':
            where.whereIn(`${fieldsName}.member_access`, grant.levels);
            return;
        default:
            (0, unreachable_1.unreachable)(grant, 'grant');
    }
}
/**
 * Whether a read includes definitions the publisher has archived.
 *
 * A member is never offered an archived field. Staff managing the list are always
 * shown one, since an archived field is still theirs to rename, restore or delete.
 */
exports.ACTIVE_ONLY = 'active-only';
exports.ANY_STATUS = 'any-status';
function storedFields(db, resource) {
    return db(resource.tables.fields);
}
// Typed with the row itself rather than the table's composite type: a read goes on to read from
// the fields as the source reads them, a subquery that type doesn't describe.
function metafieldsTable(db, resource) {
    return db(resource.tables.fields);
}
/**
 * A read of the fields built by `definitions()`, scoped to the caller and statuses it was asked
 * for. The class isn't exported and its query is private, so only `definitions()` can make one, and
 * a query that skipped that scoping can't be passed where this is expected.
 */
class ScopedDefinitions {
    #query;
    constructor(query) {
        this.#query = query;
    }
    get read() {
        return this.#query;
    }
}
/** How long a field's name and key can be, as the schema defines the columns they are kept in. */
const FieldColumnLengths = zod_1.z.object({
    name: zod_1.z.object({ maxlength: zod_1.z.number() }),
    key: zod_1.z.object({ maxlength: zod_1.z.number() }),
});
/**
 * The fields as a site reads them: as stored, except that a field in a namespace that isn't
 * available reads as archived. Which namespaces aren't is asked on every read, as it can change
 * while Ghost runs.
 */
function fieldSource(resource, namespaces) {
    const tableName = resource.tables.fields;
    // The canonical schema, which the migrations and models also read, so these can't drift from
    // the database.
    const columns = FieldColumnLengths.parse(schema_1.default[tableName]);
    const asRead = (db, rows) => {
        const unavailable = namespaces.unavailable();
        return rows.select(...COLUMNS_BESIDE_STATUS, 
        // An empty list makes no valid `IN`, and with nothing unavailable every status reads as
        // stored anyway.
        unavailable.length === 0
            ? 'status'
            : db.raw('CASE WHEN ?? IN (?) THEN ? ELSE ?? END AS ??', [
                'namespace',
                unavailable,
                schema_2.FIELD_STATUS.archived,
                'status',
                'status',
            ]));
    };
    const source = {
        name: tableName,
        maxLength: { name: columns.name.maxlength, key: columns.key.maxlength },
        readable(query, caller) {
            return readableBy(query, tableName, namespaces.readable(caller));
        },
        table(db) {
            return storedFields(db, resource);
        },
        asRead(db, alias = tableName) {
            return asRead(db, db(tableName)).as(alias);
        },
        definitions(db, scope) {
            let query = metafieldsTable(db, resource);
            // Applied while the query still reads the table by its name, then pointed at the fields as
            // the source reads them, under the same name: the NQL bridge qualifies every column with
            // whatever the query reads from, and a subquery is no name to qualify one with.
            if (scope.filter) {
                query = (0, mongo_knex_1.default)(query, scope.filter, { tableName });
            }
            query = query.from(source.asRead(db));
            if (scope.namespace !== undefined) {
                query = query.where(`${tableName}.namespace`, scope.namespace);
            }
            if (scope.field !== undefined) {
                query = query
                    .where(`${tableName}.namespace`, scope.field.namespace)
                    .where(`${tableName}.key`, scope.field.key);
            }
            if (scope.status === exports.ACTIVE_ONLY) {
                query = query.where(`${tableName}.status`, schema_2.FIELD_STATUS.active);
            }
            if (scope.limit !== undefined) {
                query = query.limit(scope.limit);
            }
            return new ScopedDefinitions(source.readable(query, scope.caller));
        },
        locked(trx, namespace, keys) {
            // Locked inside, as MySQL takes no lock on the rows behind a derived table for a lock asked
            // of the query around it.
            const rows = trx(tableName).where('namespace', namespace).whereIn('key', keys).forShare();
            return trx.from(asRead(trx, rows).as(tableName));
        },
    };
    return source;
}
/** The columns a row that points at a field holds it in: namespace and key together. */
function fieldReference(field) {
    return { metafield_namespace: field.namespace, metafield_key: field.key };
}
/**
 * Joins a row that points at a field to that field. On namespace and key together, since
 * a key alone names a field in every namespace that has one.
 */
function onField(fieldsName, pointingTable) {
    return function () {
        this.on(`${fieldsName}.namespace`, `${pointingTable}.metafield_namespace`).andOn(`${fieldsName}.key`, `${pointingTable}.metafield_key`);
    };
}
/**
 * The publisher's order, applied to every read of the list, whose fields are read under
 * `fieldsName`. Here for the same reason the
 * status filter is: a read that forgets it comes back in whatever order the engine chose.
 *
 * Each namespace is its own list with its own ranks, so a read across several keeps each
 * one together. `created_at` orders a site that has never reordered, where every row still
 * holds the default rank; `id` settles the rest so the order is total.
 */
function inFieldOrder(query, fieldsName) {
    query
        .orderBy(`${fieldsName}.namespace`, 'asc')
        .orderBy(`${fieldsName}.sort_order`, 'asc')
        .orderBy(`${fieldsName}.created_at`, 'asc')
        .orderBy(`${fieldsName}.id`, 'asc');
    return query;
}
