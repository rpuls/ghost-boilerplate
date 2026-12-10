"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SegmentsService = exports.SegmentEdit = exports.NewSegment = void 0;
const database_info_1 = __importDefault(require("@tryghost/database-info"));
const errors_1 = __importDefault(require("@tryghost/errors"));
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const zod_1 = require("zod");
const db_errors_1 = require("../../lib/db-errors");
const date_1 = require("../../lib/db-types/date");
const json_1 = require("../../lib/db-types/json");
const ensure_transaction_1 = require("../../lib/ensure-transaction");
const sortable_1 = require("../../lib/sortable");
const changes_1 = require("./changes");
const errors_2 = require("./errors");
const models_1 = require("./models");
const slugs_1 = require("./slugs");
/** A segment a command adds. */
exports.NewSegment = models_1.SegmentData.pick({ name: true, slug: true, filter: true }).partial({
    slug: true,
});
/**
 * A change to a segment's name, its filter, or both. What a change leaves out stays as it is
 * stored, so a change that gives only the filter can't undo a rename made since the caller read
 * the segment. A change can give the segment's own slug back, so that a segment as the API
 * returns it is a valid change. Any other slug is rejected: a segment's slug doesn't change.
 */
exports.SegmentEdit = exports.NewSegment.partial();
const NewSegmentRules = models_1.Segment.pick({ name: true, slug: true, filter: true }).partial({
    slug: true,
});
const TABLE = 'segments';
const DbSegment = models_1.SegmentData.omit({ history: true, usage: true }).extend({
    created_at: date_1.DbDate,
    updated_at: date_1.DbDate,
});
/** The columns a segment is read from: one for each of its fields. */
const COLUMNS = DbSegment.keyof().options;
/**
 * Newest first. Times go down to the second, so ties are broken by id: ObjectIds increase over
 * time, so a higher id is newer.
 */
const newestFirst = (a, b) => b.created_at.getTime() - a.created_at.getTime() || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);
/**
 * A segment's history, as a read includes it: one column of JSON holding each action History
 * holds for the segment that a history lists, with the name of the staff user who made it.
 */
const history = {
    select(query, db) {
        const entry = `JSON_OBJECT('id', actions.id, 'event', actions.event, 'actor', JSON_OBJECT('id', actions.actor_id, 'name', users.name), 'created_at', actions.created_at)`;
        // MySQL's driver hands over a JSON result already parsed, so it is cast to the text that
        // SQLite hands over. MySQL gives NULL for a segment with no entries, and SQLite `[]`.
        const entries = database_info_1.default.isMySQL(db)
            ? `CAST(JSON_ARRAYAGG(${entry}) AS CHAR)`
            : `JSON_GROUP_ARRAY(${entry})`;
        query.select(db('actions')
            // Left join, so actions by deleted users still show, just without a name.
            .leftJoin('users', 'users.id', 'actions.actor_id')
            .where('actions.resource_type', 'segment')
            .whereIn('actions.event', models_1.SEGMENT_HISTORY_EVENTS)
            .where('actions.resource_id', db.ref(`${TABLE}.id`))
            .select(db.raw(entries))
            .as('history'));
    },
    /**
     * The column as the segment's history, newest first, which the schema sorts because MySQL can't
     * order the entries of an aggregate.
     */
    field: (0, json_1.DbJson)(zod_1.z.array(models_1.SegmentHistoryEntry.extend({ created_at: date_1.DbDateText })), {
        message: "A segment's history is not JSON.",
    })
        .nullable()
        .transform((entries) => (entries ?? []).sort(newestFirst)),
};
const soonestFirst = (a, b) => (a.published_at?.getTime() ?? Infinity) - (b.published_at?.getTime() ?? Infinity) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const usage = {
    select(query, db) {
        const post = `JSON_OBJECT('id', posts.id, 'title', posts.title, 'status', posts.status, 'published_at', posts.published_at)`;
        const posts = database_info_1.default.isMySQL(db)
            ? `CAST(JSON_ARRAYAGG(${post}) AS CHAR)`
            : `JSON_GROUP_ARRAY(${post})`;
        query.select(db('posts_segments')
            .join('posts', 'posts.id', 'posts_segments.post_id')
            .where('posts_segments.segment_slug', db.ref(`${TABLE}.slug`))
            .select(db.raw(posts))
            .as('usage'));
    },
    field: (0, json_1.DbJson)(zod_1.z.array(models_1.SegmentUsagePost.extend({ published_at: date_1.DbDateText.nullable() })), {
        message: "A segment's usage is not JSON.",
    })
        .nullable()
        .transform((posts) => ({ posts: (posts ?? []).sort(soonestFirst) })),
};
/**
 * What a read of a segment can include, by the name a request gives. Each adds itself to the
 * read's query, so the read stays one query whatever it includes.
 */
const INCLUSIONS = { history, usage };
/**
 * Segments as a query returns them, each with its history and its usage when the query selected
 * them.
 */
const DbSegments = zod_1.z.array(DbSegment.extend({ history: history.field.optional(), usage: usage.field.optional() }));
/** Members' ids, as the reads of a segment's members pluck them. */
const MemberIds = zod_1.z.array(zod_1.z.string());
/** A new segment's id. */
const newId = () => models_1.SegmentId.parse(new bson_objectid_1.default().toHexString());
/** Rejects a change because no segment has the id in the request. */
function notFound() {
    throw new errors_2.SegmentNotFoundError();
}
/**
 * Segments: named filters over members, which Admin shows as saved member views. They are rows
 * of the segments table, in the order of the table's sortable collection.
 *
 * The table's unique indexes decide whether another segment has a name or a slug a caller gives,
 * and a write they reject is rejected as taken. They compare by the database's collation: MySQL's
 * ignores case and accents, so it counts "VIP" and "vip", and "Cafe" and "Café", as one name.
 * SQLite, until it is no longer supported, compares bytes. A minted slug is one no stored segment
 * has, and the index still rejects one another request takes at the same time.
 *
 * Each segment has a readable slug, which a members filter names it by and which doesn't change
 * when the segment is renamed. A caller
 * that adds a segment can give its slug, which has to be one a filter can name and that no other
 * segment has; otherwise the slug is minted from the name. Two segments can't have one slug, and
 * a deleted segment's slug can be given to a segment added later.
 *
 * Every method reads or writes through the executor it's given. Given a transaction, a command
 * joins it; given a plain connection, it opens its own. Each command but a reorder, which History
 * doesn't record, reports the change it made through `onSegmentUpdated` as its last step inside
 * the transaction, so a failure there fails the command. A command that opened its own transaction rolls the change back. A command that
 * joined a transaction leaves the rollback to the caller, who must not commit after a failure.
 * A change that is rejected has written nothing, so a caller's transaction can go on after it.
 *
 * Each command records a span through `tracking`, with whether it succeeded, was rejected or
 * failed.
 */
class SegmentsService {
    knex;
    tracking;
    onSegmentUpdated;
    resolveMembersFilter;
    rows = (0, sortable_1.sortable)(TABLE);
    constructor({ knex, tracking, onSegmentUpdated, resolveMembersFilter }) {
        this.knex = knex;
        this.tracking = tracking;
        this.onSegmentUpdated = onSegmentUpdated;
        this.resolveMembersFilter = resolveMembersFilter;
    }
    /** The segments `criteria` selects, in order: every segment without any criteria. */
    async browse(criteria = {}, executor = this.knex) {
        const query = this.rows.inOrder(executor, {});
        if (criteria.slugs !== undefined) {
            if (criteria.slugs.length === 0) {
                return [];
            }
            query.whereIn(`${TABLE}.slug`, criteria.slugs);
        }
        const selected = query.select(COLUMNS.map((column) => `${TABLE}.${column}`));
        for (const name of criteria.include ?? []) {
            INCLUSIONS[name].select(selected, executor);
        }
        return zod_1.z.decode(DbSegments, await selected);
    }
    /**
     * The segment with `id`, read in one query with what `include` names joined to it. Fails with a
     * SegmentNotFoundError when there's no such segment.
     */
    async read(id, { include = [] } = {}, executor = this.knex) {
        const query = executor(TABLE)
            .where(`${TABLE}.id`, id)
            .select(COLUMNS.map((column) => `${TABLE}.${column}`));
        for (const name of include) {
            INCLUSIONS[name].select(query, executor);
        }
        const [segment] = zod_1.z.decode(DbSegments, await query);
        if (!segment) {
            throw new errors_2.SegmentNotFoundError();
        }
        return segment;
    }
    /**
     * The segment with `id` and the ids of every member its filter selects now, which are the
     * members the members list shows for `segment:<slug>`. The ids are read whole, by one statement
     * after the segment's, so they are the members the returned segment's filter selects. Fails
     * with a SegmentNotFoundError when there's no such segment.
     */
    async members(id, executor = this.knex) {
        const { segment, members } = await this.membersOf(id, executor);
        const memberIds = MemberIds.parse(await members.query().pluck('members.id'));
        return { segment, memberIds };
    }
    /**
     * Which of `memberIds` the filter of the segment with `id` selects now, read in one statement.
     * An id no member has isn't selected. Fails as `members` does.
     */
    async membersAmong(id, memberIds, executor = this.knex) {
        const { members } = await this.membersOf(id, executor);
        const query = members.query().whereIn('members.id', memberIds);
        return new Set(MemberIds.parse(await query.pluck('members.id')));
    }
    /**
     * Whether the filter of the segment with `id` selects the member with `memberId` now. False
     * for an id no member has. Fails as `members` does.
     */
    async hasMember(id, memberId, executor = this.knex) {
        return (await this.membersAmong(id, [memberId], executor)).has(memberId);
    }
    /**
     * Adds a segment after the others, and returns it, created now and not yet edited. Its slug is
     * the one `input` gives, or else the first slug minted from its name that no other segment has.
     * Fails with a ValidationError when another segment has the name, when its filter isn't valid
     * NQL or names a segment, or when `input` gives a slug that a filter can't name or that another
     * segment has. Another segment can have the same filter.
     */
    add(context, input, executor = this.knex) {
        return this.tracking.change('add', () => (0, ensure_transaction_1.ensureTransaction)(executor, async (trx) => {
            const { name, slug, filter } = (0, models_1.decodeOrReject)(NewSegmentRules, input);
            if (slug !== undefined && !(0, models_1.readsBackInFilter)(slug)) {
                throw new errors_2.SlugUnusableError();
            }
            // One time for both, so a new segment's `updated_at` is its `created_at`.
            const now = (0, date_1.databaseNow)();
            const segment = { id: newId(), name, filter, created_at: now, updated_at: now };
            const added = slug === undefined
                ? await this.insertMinted(trx, segment)
                : await this.insertGiven(trx, { ...segment, slug });
            await this.onSegmentUpdated(trx, context, new changes_1.SegmentAdded(added));
            return added;
        }));
    }
    /**
     * Changes the name, the filter, or both, of the segment with `id`, and returns it, edited now.
     * Its slug and its place stay as they are. Fails with a NotFoundError when there's no such
     * segment, and with a ValidationError when another segment has the name, or when `input` has a
     * slug other than the segment's own, because a segment's slug can't change. A change that
     * leaves the name and the filter as they are changes nothing, so nothing is written or
     * reported, and the segment keeps the time it was last edited.
     */
    edit(context, id, input, executor = this.knex) {
        return this.tracking.change('edit', (attempt) => (0, ensure_transaction_1.ensureTransaction)(executor, async (trx) => {
            const previous = (await this.lock(id, trx)) ?? notFound();
            const edited = (0, models_1.decodeOrReject)(models_1.Segment, {
                ...previous,
                name: input.name ?? previous.name,
                filter: input.filter ?? previous.filter,
            }, previous);
            if (input.slug !== undefined && input.slug !== previous.slug) {
                throw new errors_2.SlugChangedError();
            }
            const name = input.name === undefined ? previous.name : edited.name;
            const filter = edited.filter.text;
            if (name === previous.name && filter === previous.filter) {
                attempt.unchanged();
                return previous;
            }
            const segment = { ...previous, name, filter, updated_at: (0, date_1.databaseNow)() };
            attempt.editing(previous, segment);
            try {
                await trx(TABLE)
                    .where('id', previous.id)
                    .update({ name, filter, updated_at: (0, date_1.toDatabaseDate)(segment.updated_at) });
            }
            catch (err) {
                if ((0, db_errors_1.uniqueViolationColumn)(err, TABLE) === 'name') {
                    throw new errors_2.NameTakenError();
                }
                throw err;
            }
            await this.onSegmentUpdated(trx, context, new changes_1.SegmentEdited(previous, segment));
            return segment;
        }));
    }
    /**
     * Puts the segments in the order of `ids`, and returns them in it. Fails with a ValidationError,
     * and changes nothing, unless `ids` names every segment exactly once.
     */
    reorder(ids, executor = this.knex) {
        return this.tracking.change('reorder', () => (0, ensure_transaction_1.ensureTransaction)(executor, async (trx) => {
            // Nothing may read before the collection's reorder locks the segments: the first plain
            // read fixes what the transaction sees, and could then list a segment deleted since.
            try {
                await this.rows.reorder(trx, {}, ids);
            }
            catch (err) {
                // The collection's reorder fails with a ValidationError only for an incomplete order.
                if (err instanceof errors_1.default.ValidationError) {
                    throw new errors_2.OrderOutOfDateError();
                }
                throw err;
            }
            return this.browse({}, trx);
        }));
    }
    /**
     * Deletes the segment with `id`, and returns it. Fails with a NotFoundError when there's no
     * such segment, and with a ValidationError when a post's pending send names it.
     */
    destroy(context, id, executor = this.knex) {
        return this.tracking.change('delete', () => (0, ensure_transaction_1.ensureTransaction)(executor, async (trx) => {
            const segment = (await this.lock(id, trx)) ?? notFound();
            try {
                await trx(TABLE).where('id', segment.id).del();
            }
            catch (err) {
                if ((0, db_errors_1.isForeignKeyViolation)(err)) {
                    throw new errors_2.SegmentInUseError();
                }
                throw err;
            }
            await this.onSegmentUpdated(trx, context, new changes_1.SegmentDeleted(segment));
            return segment;
        }));
    }
    /**
     * Inserts `segment` under the slug it was given. Rejects it when the table rejects the row
     * because another segment has the name or the slug: the caller asked for this slug, so no other
     * is tried.
     */
    async insertGiven(trx, segment) {
        const clash = await this.insert(trx, segment);
        if (clash === 'name') {
            throw new errors_2.NameTakenError();
        }
        if (clash === 'slug') {
            throw new errors_2.SlugTakenError();
        }
        return zod_1.z.encode(models_1.Segment, segment);
    }
    /**
     * Inserts `segment` under the first slug minted from its name that no stored segment has, and
     * returns it with that slug. The table rejects the row when another segment has the name, which
     * rejects the segment, or the slug, which one another request added at the same time can have:
     * a taken slug is skipped for the next one minted, so segments added at the same time whose
     * names mint the same slug are all added. Fails with a ValidationError when every slug minted
     * from the name is taken.
     */
    async insertMinted(trx, segment) {
        // Read first, so that a name whose slugs are mostly taken isn't inserted once for each of them
        const taken = new Set((await this.browse({}, trx)).map(({ slug }) => slug));
        for (const slug of (0, slugs_1.slugsForName)(segment.name, taken)) {
            const added = { ...segment, slug };
            const clash = await this.insert(trx, added);
            if (clash === undefined) {
                return zod_1.z.encode(models_1.Segment, added);
            }
            if (clash === 'name') {
                throw new errors_2.NameTakenError();
            }
        }
        throw new errors_2.NoFreeSlugError();
    }
    /**
     * Inserts `segment` after the others. Returns which value another segment has when the table's
     * unique index rejects the row, which the database's error names, and undefined when the row
     * is added. Any other rejection is thrown as it is.
     */
    async insert(trx, segment) {
        try {
            await this.rows.insert(trx, {}, {
                ...zod_1.z.encode(models_1.Segment, segment),
                created_at: (0, date_1.toDatabaseDate)(segment.created_at),
                updated_at: (0, date_1.toDatabaseDate)(segment.updated_at),
            });
            return undefined;
        }
        catch (err) {
            const column = (0, db_errors_1.uniqueViolationColumn)(err, TABLE);
            if (column === 'name' || column === 'slug') {
                return column;
            }
            throw err;
        }
    }
    /**
     * The segment with `id`, and its filter resolved as a members filter. A stored filter the
     * members list would reject for this segment is rejected before it is resolved.
     */
    async membersOf(id, executor) {
        const segment = await this.read(id, {}, executor);
        const { filter } = (0, models_1.decodeOrReject)(models_1.Segment, segment, segment);
        return { segment, members: await this.resolveMembersFilter(filter.condition, executor) };
    }
    /** The segment with `id`, if there is one, with its row locked until `trx` ends. */
    async lock(id, trx) {
        const row = await trx(TABLE)
            .where('id', id)
            .forUpdate()
            .first(...COLUMNS);
        return row && zod_1.z.decode(DbSegment, row);
    }
}
exports.SegmentsService = SegmentsService;
