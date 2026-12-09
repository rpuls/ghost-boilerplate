"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MetafieldValuesService = void 0;
exports.refusalError = refusalError;
const errors_1 = __importDefault(require("@tryghost/errors"));
const logging_1 = __importDefault(require("@tryghost/logging"));
const zod_1 = require("zod");
const metafield_types_1 = require("@tryghost/metafield-types");
const identity_1 = require("@tryghost/metafield-types/identity");
const schema_1 = require("./schema");
const schema_2 = __importDefault(require("../../../data/schema/schema"));
const changes_1 = require("./changes");
const ensure_transaction_1 = require("../../../lib/ensure-transaction");
const queries_1 = require("./queries");
const metafield_types_2 = require("@tryghost/metafield-types");
const stored_fields_1 = require("./stored-fields");
const storage_1 = require("./storage");
/** One option a list field has been answered with: its path, and the text one of its rows holds. */
const HeldOptionRow = zod_1.z.object({ path: zod_1.z.string(), value_text: zod_1.z.string() });
/**
 * Rows per insert statement, bounded by knex rather than by either database. SQLite takes
 * a multi-row `VALUES` perfectly well; knex's SQLite dialect emits that form only for a
 * single row and compiles anything longer into `INSERT ... SELECT ? UNION ALL SELECT ?`,
 * which SQLite refuses past 500 terms.
 *
 * Open as knex#721 since 2015, with an approved but unmerged fix in knex#5780. This can
 * go when that lands; until then the alternative is hand-written upsert SQL per engine.
 */
const UPSERT_CHUNK = 400;
/**
 * A value row's key, as read to decide which rows a write removes: the field and path it is
 * checked by, and the rest of the key, including the id column, to name the row by.
 */
const HeldValueKey = schema_1.DbMetafieldValue.pick({
    metafield_namespace: true,
    metafield_key: true,
    path: true,
}).catchall(zod_1.z.unknown());
const wireProperty = (identity) => [identity_1.QUALIFIER, identity].join(identity_1.SEPARATOR);
/**
 * Every refusal in one error.
 *
 * The API renders a single error, so the first still fills `message` and `property` and
 * a client that reads only those sees exactly what it saw before. The whole set rides in
 * `errorDetails`, which the renderer already passes through as `details`, so a client
 * that wants to mark every refused input can have them all from one attempt.
 */
function refusalError(first, rest) {
    return new errors_1.default.ValidationError({
        message: first.message,
        property: first.property,
        // Omitted when there is nothing more to say, so the common single refusal keeps the
        // shape it has always had rather than growing a one-element list.
        ...(rest.length > 0 ? { errorDetails: [first, ...rest] } : {}),
    });
}
/**
 * What a write needs of a field, decoded so its namespace and key arrive checked, and its type
 * and settings read against each other.
 */
const WritableField = (0, schema_1.storedField)({
    id: zod_1.z.string(),
    namespace: identity_1.NamespaceSchema,
    key: identity_1.KeySchema,
    name: zod_1.z.string(),
    memberAccess: metafield_types_2.MemberAccessSchema,
});
/** The column each of a writable field's values is read from, keyed so none is left out. */
const WRITABLE_FIELD_COLUMNS = {
    id: 'id',
    namespace: 'namespace',
    key: 'key',
    name: 'name',
    memberAccess: 'member_access',
    type: 'type',
    settings: 'settings',
};
/** A field's identity with its type and settings, for reading its values. */
const DbTypedField = (0, schema_1.storedField)({ namespace: identity_1.NamespaceSchema, key: identity_1.KeySchema });
/** The columns of a field's identity, type and settings, keyed so none is left out. */
const TYPED_FIELD_COLUMNS = Object.keys({
    namespace: true,
    key: true,
    type: true,
    settings: true,
});
/**
 * The columns of the joined read of values, each as `values` and `fields` name it. Keyed by the
 * row it is parsed as, so a column the row reads can't be left out of the select. The id column
 * is read as `resource_id`, whatever it is called.
 */
function storedValueColumns(resource, fields) {
    const values = resource.tables.values;
    return {
        resource_id: `${values}.${resource.idColumn}`,
        namespace: `${fields}.namespace`,
        key: `${fields}.key`,
        type: `${fields}.type`,
        path: `${values}.path`,
        value_text: `${values}.value_text`,
    };
}
/**
 * Every value an import writes came out of its file, whichever column carried it. An import
 * has no id to give until its runs are stored with one, so it names its kind only.
 */
const IMPORTED = {
    writtenBy: { type: 'import', id: null },
    source: 'import',
};
/**
 * What each member or post holds for each defined field, for one resource. Separate from the
 * definitions service because a value belongs to its member or post and a definition belongs to
 * the site's settings, which are different aggregates rather than different layers.
 */
class MetafieldValuesService {
    knex;
    resource;
    fields;
    namespaces;
    /** A getter, not a number: the ceiling is an operator setting that changes between requests. */
    getMaxDefinitions;
    tracking;
    onValuesWritten;
    /**
     * The columns a value row is keyed by, from the canonical schema, so a write's conflict target
     * cannot fall behind the table's primary key. Only SQLite would notice if it did: MySQL ignores
     * a conflict target, and SQLite refuses one that names no key.
     */
    valueKey;
    valuesInput;
    constructor({ knex, resource, fields, namespaces, getMaxDefinitions, tracking, onValuesWritten, }) {
        this.knex = knex;
        this.resource = resource;
        this.fields = fields;
        this.namespaces = namespaces;
        this.getMaxDefinitions = getMaxDefinitions;
        this.tracking = tracking;
        this.onValuesWritten = onValuesWritten;
        this.valueKey = zod_1.z
            .object({
            '@@PRIMARY_KEY@@': zod_1.z.array(zod_1.z.union([schema_1.DbMetafieldValue.keyof(), zod_1.z.literal(resource.idColumn)])),
        })
            .parse(schema_2.default[resource.tables.values])['@@PRIMARY_KEY@@'];
        // From the fields table's `key` column, so no key a site could hold is rejected.
        this.valuesInput = zod_1.z.record(zod_1.z.string().max(fields.maxLength.key * 2 + 1), zod_1.z.unknown());
    }
    // The query is scoped to the caller, so a field they may not see is absent from
    // the map and the caller reports it as unknown. Looking up unscoped and rejecting
    // afterwards would let a member tell a hidden field from an undefined one by the
    // reply they got.
    async allowedFieldsByIdentity(executor, identities, caller) {
        // A write names whole fields, so an identity naming a part is one no field answers to.
        const keysByNamespace = new Map();
        for (const text of identities) {
            const identity = zod_1.z.safeDecode(identity_1.IdentityTextSchema, text);
            if (identity.success && identity.data.parts.length === 0) {
                const { namespace, key } = identity.data;
                keysByNamespace.set(namespace, [...(keysByNamespace.get(namespace) ?? []), key]);
            }
        }
        if (keysByNamespace.size === 0) {
            return new Map();
        }
        const rows = await this.fields
            .definitions(executor, { caller, status: queries_1.ACTIVE_ONLY })
            .read.where((query) => {
            for (const [namespace, keys] of keysByNamespace) {
                query.orWhere((inNamespace) => inNamespace.where('namespace', namespace).whereIn('key', keys));
            }
        })
            .select(WRITABLE_FIELD_COLUMNS);
        const allowed = new Map();
        for (const row of rows) {
            // A field that can't be read even with its type's defaults is skipped rather than thrown, the
            // way an unreadable value is: the write then reports this one field as unknown instead of
            // failing every other value it carries.
            const field = (0, stored_fields_1.readStoredField)(row, WritableField, {
                reader: 'values',
                tracking: this.tracking,
            });
            if (!field) {
                continue;
            }
            allowed.set(zod_1.z.encode(identity_1.IdentityTextSchema, {
                namespace: field.namespace,
                key: field.key,
                parts: [],
            }), field);
        }
        return allowed;
    }
    /**
     * One member's or post's metafields, or undefined if it has none. Given an executor, reads inside that
     * transaction.
     */
    async getValuesFor(resourceId, caller, executor = this.knex) {
        return (await this.getValuesForMany([resourceId], caller, executor)).get(resourceId);
    }
    /**
     * The type and settings of each active field the caller can read, keyed by identity. A field
     * whose settings can't be read is read with its type's defaults, and one that can't be read even
     * so is left out, and its values with it.
     */
    async typedFields(executor, caller) {
        const rows = await this.fields
            .definitions(executor, { caller, status: queries_1.ACTIVE_ONLY })
            .read.select(...TYPED_FIELD_COLUMNS);
        const typedFields = new Map();
        for (const row of rows) {
            const field = (0, stored_fields_1.readStoredField)(row, DbTypedField, {
                reader: 'values',
                tracking: this.tracking,
            });
            if (field) {
                typedFields.set([field.namespace, field.key].join(identity_1.SEPARATOR), field);
            }
        }
        return typedFields;
    }
    /**
     * Metafields for each member or post, keyed by its id. Only active fields the caller can read are
     * included. One with no metafields has no entry. Given an executor, reads inside that
     * transaction.
     */
    async getValuesForMany(resourceIds, caller, executor = this.knex) {
        if (resourceIds.length === 0) {
            return new Map();
        }
        // Not ordered by field: these rows become an object keyed by field, and an object
        // cannot carry an order. `path` is ordered so composite parts assemble the same
        // way every time.
        const valuesTable = this.resource.tables.values;
        const rows = await this.fields
            .readable(executor(valuesTable).join(this.fields.asRead(executor), (0, queries_1.onField)(this.fields.name, valuesTable)), caller)
            .whereIn(`${valuesTable}.${this.resource.idColumn}`, resourceIds)
            .where(`${this.fields.name}.status`, schema_1.FIELD_STATUS.active)
            .orderBy(`${valuesTable}.path`, 'asc')
            .select(storedValueColumns(this.resource, this.fields.name));
        const stored = [];
        for (const row of rows) {
            try {
                stored.push(schema_1.DbStoredValueRow.parse(row));
            }
            catch (err) {
                logging_1.default.warn({
                    event: { name: 'members.metafields.value_unreadable' },
                    err,
                    metafieldNamespace: row.namespace,
                    metafieldKey: row.key,
                    path: row.path,
                }, 'Skipping an unreadable metafield value');
            }
        }
        // Each field's type and settings are read once, from its definition, rather than beside every
        // row: a list's settings would otherwise come back once for every answer, and one read can
        // cover a whole list or export.
        const typedFields = stored.length > 0 ? await this.typedFields(executor, caller) : new Map();
        const typedField = ({ namespace, key }) => typedFields.get([namespace, key].join(identity_1.SEPARATOR)) ?? null;
        // Counted per field and logged once, because one read can cover a whole list or export, and a
        // field with stray rows would otherwise log once per member.
        const misshapen = new Map();
        const values = (0, storage_1.valuesFromRows)(stored, (row, fieldRows) => {
            const field = typedField(row);
            return field
                ? (0, storage_1.storedValueAs)(field, fieldRows, () => {
                    const identity = [row.namespace, row.key].join(identity_1.SEPARATOR);
                    const counted = misshapen.get(identity) ?? {
                        namespace: row.namespace,
                        key: row.key,
                        members: 0,
                    };
                    misshapen.set(identity, { ...counted, members: counted.members + 1 });
                })
                : undefined;
        });
        for (const { namespace, key, members } of misshapen.values()) {
            logging_1.default.warn({
                event: { name: 'members.metafields.value_misshapen' },
                metafieldNamespace: namespace,
                metafieldKey: key,
                members,
            }, 'Skipping stored metafield rows that do not fit their type');
        }
        return values;
    }
    parseValues(input) {
        const parsed = this.valuesInput.safeParse(input);
        if (!parsed.success) {
            throw new errors_1.default.ValidationError({
                message: 'Custom field values must be an object keyed by field identity.',
                property: identity_1.QUALIFIER,
            });
        }
        return parsed.data;
    }
    unwrapWire(input) {
        if (input === undefined) {
            return undefined;
        }
        if (!(0, metafield_types_1.isRecordValue)(input)) {
            throw new errors_1.default.ValidationError({
                message: 'Metafields must be an object keyed by namespace.',
                property: identity_1.QUALIFIER,
            });
        }
        const identified = {};
        for (const [namespace, values] of Object.entries(input)) {
            if (!(0, metafield_types_1.isRecordValue)(values)) {
                throw new errors_1.default.ValidationError({
                    message: 'Metafield values must be an object keyed by field key.',
                    property: [identity_1.QUALIFIER, namespace].join(identity_1.SEPARATOR),
                });
            }
            for (const [key, raw] of Object.entries(values)) {
                // Joined as text, not written by the codec: these segments are unchecked, and a write
                // naming a field that cannot exist is refused under the name it gave.
                identified[[namespace, key].join(identity_1.SEPARATOR)] = raw;
            }
        }
        return identified;
    }
    /**
     * Resolve input into the writes it implies, writing nothing. Returned so a caller can
     * validate before opening a transaction it would otherwise have to unwind, then apply
     * the same plan without re-resolving it. A value the site won't accept refuses the whole
     * write, with every refusal at once.
     */
    async planWrite(input, caller, executor = this.knex) {
        const { writes, refusals } = await this.planOrRefuse(input, caller, undefined, executor);
        const [first, ...rest] = refusals;
        if (first) {
            throw refusalError(first, rest);
        }
        return writes;
    }
    /**
     * Resolve input into the writes for the values the site accepts, and what it refuses of the
     * rest, writing nothing, for a caller that saves what it can or decides for itself what a
     * refusal means. A write that can't be planned at all, such as one naming too many fields,
     * still throws.
     *
     * A refusal names the value it refuses the way the API's body names it,
     * `metafields.<namespace>.<key>`. A caller that took the value under another name, such as a
     * port, passes `named`, given the value's identity, and every refusal names the value that way
     * instead, in its property and its message, so a client is told about what it sent rather than
     * about a field it may not know of.
     */
    async planOrRefuse(input, caller, named, executor = this.knex) {
        const propertyOf = named ?? wireProperty;
        const nameOf = named ?? ((identity) => identity);
        const values = this.parseValues(input);
        const identities = Object.keys(values);
        // Bounded by the definitions ceiling, which also holds the lookup below inside
        // the driver's bound-parameter limit.
        const maxKeys = this.getMaxDefinitions();
        if (identities.length > maxKeys) {
            throw new errors_1.default.ValidationError({
                message: `Custom field values are limited to ${maxKeys} fields per request.`,
                property: identity_1.QUALIFIER,
            });
        }
        const byIdentity = await this.allowedFieldsByIdentity(executor, identities, caller);
        const writes = [];
        // Gathered rather than thrown as they are found. A write names several values, and
        // a composite is several again, so refusing at the first leaves someone correcting
        // one part per round trip to learn what was wrong with the rest.
        const refusals = [];
        for (const [identity, raw] of Object.entries(values)) {
            const field = byIdentity.get(identity);
            if (!field) {
                refusals.push({
                    message: `Unknown custom field: ${nameOf(identity)}`,
                    property: propertyOf(identity),
                });
                continue;
            }
            // A different refusal from the unknown-field one above: this caller can
            // already see the field, so naming it discloses nothing.
            if (!this.namespaces.canWrite(caller, field)) {
                refusals.push({
                    message: `Cannot set custom field: ${nameOf(identity)}`,
                    property: propertyOf(identity),
                });
                continue;
            }
            // `null` clears any field; any other value, `''` and `[]` included, must pass the field's rule.
            if (raw === null) {
                writes.push({ field });
                continue;
            }
            // Message only, no `context`: the API error handler moves a message into
            // `context` when `context` is empty and prepends it when it is not, so
            // anything added here reaches the client glued to the front of the reason.
            // Which field failed rides in `property`.
            const acceptance = (0, metafield_types_1.accept)((0, metafield_types_1.shaped)(field), raw);
            if (!acceptance.success) {
                // Every issue, not the first: a value with parts fails once per part, and each
                // names the part it belongs to, which is what lets a client mark them all.
                for (const issue of acceptance.issues) {
                    refusals.push({
                        message: issue.message,
                        property: [propertyOf(identity), ...issue.path].join(identity_1.SEPARATOR),
                    });
                }
                continue;
            }
            writes.push({ field, accepted: acceptance.accepted });
        }
        return { writes, refusals };
    }
    /**
     * Apply a plan from `planWrite`.
     *
     * A write touches the paths it names and nothing else, at every level: naming a part
     * as `null` clears that part, naming the field as `null` clears all of them, and saying
     * nothing about a path leaves it alone, so a caller that does not know
     * about a field cannot erase it. A list is the one value replaced whole: the options a
     * write picks are all it holds afterwards.
     *
     * `writtenBy` and `source` are required and have no default: every writer has to name
     * itself and where it wrote, so a new one cannot quietly inherit the identity of
     * whichever was written first.
     *
     * Always transactional. Given a transaction as `executor` it joins that transaction, so a
     * failed value write takes the member save it joined with it; given a plain connection it
     * opens its own.
     *
     * Every write also puts an entry on the member's activity feed, naming the fields it
     * touched and who wrote them where, in the same transaction, so the feed cannot name a
     * change that was not stored or miss one that was. A value has more than one author,
     * and the feed is where a publisher finds out which of them changed it.
     *
     * Every write is reported to the metafields tracking, saying where it was made and whether it
     * was stored, so a dashboard can follow how each place saves values. A value `planWrite`
     * refuses never gets here: the refusal is answered to whoever wrote it.
     */
    async applyWrite(resourceId, writes, origin, executor = this.knex) {
        if (writes.length === 0) {
            return;
        }
        const stored = (0, ensure_transaction_1.ensureTransaction)(executor, (trx) => this.store(trx, resourceId, writes, origin));
        // A write that joined the caller's transaction is only stored once that transaction
        // finishes without an error.
        const joined = (0, ensure_transaction_1.transactionOf)(executor);
        this.tracking.valuesWrite({ source: origin.source, fields: writes.map(({ field }) => field) }, joined ? stored.then(() => joined.executionPromise) : stored);
        await stored;
    }
    /**
     * Stores the values from one row of an import. Given the row's transaction as `executor` it
     * joins that transaction, so a value that fails takes the imported row with it; given
     * a plain connection it opens its own. The import records its run as a whole, so the row's
     * write is not reported to the tracking.
     */
    async applyImportedWrite(resourceId, writes, executor = this.knex) {
        if (writes.length === 0) {
            return;
        }
        await (0, ensure_transaction_1.ensureTransaction)(executor, (trx) => this.store(trx, resourceId, writes, IMPORTED));
    }
    /**
     * Stores a write inside `trx`, and reports it there.
     *
     * The existing values are read without a lock. On MySQL that read sees the database as it was
     * when the transaction first read anything without a lock, so it can miss values another
     * request saved to the same member or post since then. Code that may save a member or post
     * while another request saves the same one must lock its row before reading anything, as the
     * member edit does. The second save then waits for the first, and reads the values it saved.
     */
    async store(trx, resourceId, writes, origin) {
        const { writtenBy } = origin;
        const { tables, idColumn } = this.resource;
        // Built first, then sent as whole statements: a handful per write rather
        // than one per part, under one timestamp, because a write happened once
        // however many rows record it. Rows are removed one statement each, for
        // the reasons given where they are.
        const now = new Date();
        // The fields this write deletes rows from, each with a check on a row's path that says
        // whether to delete that row.
        const removals = [];
        const rows = [];
        for (const { field, accepted } of writes) {
            if (accepted === undefined) {
                removals.push({ field, removes: () => true });
                continue;
            }
            const toWrite = (0, storage_1.valueRowsToWrite)(accepted);
            const { set } = toWrite;
            switch (toWrite.mode) {
                // A set is replaced as a whole. Rows for options the new set no longer picks are
                // deleted, while rows for options it still picks are kept, along with when they were
                // first picked.
                case 'replace': {
                    const kept = new Set(set.map((row) => row.path));
                    removals.push({ field, removes: (path) => !kept.has(path) });
                    break;
                }
                case 'merge':
                    if (toWrite.cleared.length > 0) {
                        const cleared = new Set(toWrite.cleared);
                        removals.push({ field, removes: (path) => cleared.has(path) });
                    }
                    break;
            }
            rows.push(...set.map(({ path, ...columns }) => ({
                ...(0, queries_1.fieldReference)(field),
                [idColumn]: resourceId,
                path,
                ...columns,
                written_by_type: writtenBy.type,
                written_by_id: writtenBy.id,
                created_at: now,
                updated_at: now,
            })));
        }
        for (let from = 0; from < rows.length; from += UPSERT_CHUNK) {
            // Typed as the plain row because `merge` takes its columns as `keyof` the
            // builder's record, which for a composite table registration is the scope
            // names rather than the columns.
            await trx(tables.values)
                .insert(rows.slice(from, from + UPSERT_CHUNK))
                // Naming the columns rather than giving values takes each from the row
                // that lost the conflict, so every part updates to its own value.
                .onConflict(this.valueKey)
                // The writer is merged with the value, so a row names who wrote what
                // it currently holds rather than who wrote its first value.
                .merge([...storage_1.VALUE_COLUMNS, 'written_by_type', 'written_by_id', 'updated_at']);
        }
        // Rows are removed after the rows above are written, with one DELETE per row that names
        // the row by its primary key. On MySQL, at its default isolation level:
        //
        // - A DELETE that searches also locks the stretch of the index it searched through, even
        //   when it finds no rows. New members get IDs that sort next to each other, so two
        //   members created at once would lock the same stretch, then each wait for the other's
        //   lock to insert its own values there, until MySQL cancels one of the requests.
        // - MySQL can run a DELETE that names many rows as a scan of the whole table, once those
        //   rows are a large share of it, and the scan locks every row in the table.
        // - A DELETE of one row locks that row, and can also lock the end of an index page next
        //   to it. Deleting after the inserts means a write takes those locks after its last
        //   insert into this table, so it doesn't wait for another write while it holds them,
        //   unless its transaction writes values again.
        //
        // The rows written above are never ones removed here: a write sets and clears different
        // parts of a field.
        if (removals.length > 0) {
            const heldRows = await trx(tables.values)
                .select(this.valueKey)
                .where(idColumn, resourceId)
                .where((builder) => {
                for (const { field } of removals) {
                    builder.orWhere((rowsOf) => rowsOf.where((0, queries_1.fieldReference)(field)));
                }
            });
            const held = zod_1.z.array(HeldValueKey).parse(heldRows);
            const removed = held.filter((row) => removals.some(({ field, removes }) => row.metafield_namespace === field.namespace &&
                row.metafield_key === field.key &&
                removes(row.path)));
            for (const row of removed) {
                await trx(tables.values)
                    .where(Object.fromEntries(this.valueKey.map((column) => [column, row[column]])))
                    .del();
            }
        }
        await this.onValuesWritten(trx, new changes_1.ValuesWritten({
            resourceId,
            origin,
            fields: writes.map(({ field }) => ({
                namespace: field.namespace,
                key: field.key,
                name: field.name,
            })),
            at: now,
        }));
    }
    /**
     * The text of every option held for a list field, whether or not the field still offers
     * it, sorted by text. The members filter offers them all, so a publisher can find who answered
     * with an option after it was removed. A field that isn't a list is refused, and one that doesn't
     * exist, or can't be read even with its type's defaults, is not found.
     *
     * Only an active field's values are read, as the filter offers only active fields. An archived
     * field is not found, and so is every field while the host switches custom fields off, since they
     * all read as archived then, so this read gives nothing the switched-off filter doesn't offer.
     *
     * Read from the table's key: each option a field has been answered with is one path, and every row
     * under a path holds the same text, so one row is read for each.
     */
    async heldValues(field, caller, executor = this.knex) {
        const values = this.resource.tables.values;
        const [row] = await this.fields
            .definitions(executor, { caller, status: queries_1.ACTIVE_ONLY, field })
            .read.select(...TYPED_FIELD_COLUMNS);
        // A field that can't be read even with its type's defaults is treated as missing, as the
        // definitions read treats it.
        const typed = row === undefined
            ? null
            : (0, stored_fields_1.readStoredField)(row, DbTypedField, { reader: 'values', tracking: this.tracking });
        if (!typed) {
            throw new errors_1.default.NotFoundError({ message: 'Custom field not found.' });
        }
        const notAList = () => {
            throw new errors_1.default.ValidationError({
                message: "Only a list field's values can be read.",
                property: 'key',
            });
        };
        return (0, metafield_types_1.matchField)(typed, {
            scalar: notAList,
            record: notAList,
            set: async () => {
                const held = executor(values).distinct('path').where((0, queries_1.fieldReference)(field)).as('held');
                const rows = await executor.from(held).select('held.path', {
                    value_text: executor(values)
                        .select('value_text')
                        .where((0, queries_1.fieldReference)(field))
                        .whereRaw('?? = ??', [`${values}.path`, 'held.path'])
                        .limit(1),
                });
                return (0, storage_1.heldOptionTexts)(zod_1.z.array(HeldOptionRow).parse(rows));
            },
        });
    }
}
exports.MetafieldValuesService = MetafieldValuesService;
