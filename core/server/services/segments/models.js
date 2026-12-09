"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SEGMENT_LIST_INCLUSIONS = exports.SEGMENT_INCLUSIONS = exports.Segment = exports.SegmentData = exports.SegmentUsage = exports.SegmentUsagePost = exports.SegmentHistoryEntry = exports.SEGMENT_HISTORY_EVENTS = exports.SegmentFilter = exports.MAX_FILTER_BYTES = exports.normalizeName = exports.SegmentName = exports.MAX_NAME_LENGTH = exports.SegmentSlug = exports.MAX_SLUG_LENGTH = exports.SEGMENT_KEY = exports.SegmentId = void 0;
exports.readsBackInFilter = readsBackInFilter;
exports.isPlainObject = isPlainObject;
exports.namesSegment = namesSegment;
exports.filterNamesSegment = filterNamesSegment;
exports.decodeOrReject = decodeOrReject;
const errors_1 = __importDefault(require("@tryghost/errors"));
const zod_1 = require("zod");
const text_1 = require("../../lib/db-types/text");
const filters_1 = require("../../lib/filters");
const slug_1 = require("../../lib/slug");
/** What identifies a segment in the API. Callers treat it as opaque. */
exports.SegmentId = zod_1.z.string().brand('SegmentId');
/** The members filter key that names a segment. */
exports.SEGMENT_KEY = 'segment';
/** The most characters a segment's slug can have, which is what the table's column holds. */
exports.MAX_SLUG_LENGTH = 191;
/**
 * A segment's slug, which a members filter names the segment by, as in `segment:all-paid`: a
 * readable name in words of lowercase letters and digits joined by single hyphens, no longer than
 * the table's column holds. A segment gets the slug the caller that adds it gives, when a filter
 * can name a segment by that slug and no other segment has it, and otherwise one the server mints
 * from its name. The slug doesn't change after that.
 *
 * This reads a hyphen slug, in the format the slug minting module defines, that fits the column:
 * what a stored slug, a slug a request gives and a slug a filter names are held to. A slug the
 * server mints, and a slug a caller gives a new segment, also has to satisfy `readsBackInFilter`.
 */
exports.SegmentSlug = zod_1.z
    .string({ error: 'Slug must be a string' })
    .max(exports.MAX_SLUG_LENGTH, { error: `Slug cannot be longer than ${exports.MAX_SLUG_LENGTH} characters` })
    .pipe((0, slug_1.slugSchema)('-', 'Slug'));
/**
 * Whether the filter parser reads `slug` back as itself when a members filter holds it without
 * quotes, as `segment:<slug>`, as it reads a label's slug. The parser reads some text without
 * quotes as something else, such as `2024` as a number, `null` as no value and `now-1d` as a
 * date, so this asks the parser rather than listing them. A slug is checked when it is minted and
 * when a caller gives one to a new segment, not when a stored slug is read: a later change to the
 * parser then can't make a stored segment unreadable.
 */
function readsBackInFilter(slug) {
    try {
        const parsed = (0, filters_1.parseFilter)(`${exports.SEGMENT_KEY}:${slug}`);
        return Object.keys(parsed).length === 1 && parsed[exports.SEGMENT_KEY] === slug;
    }
    catch {
        return false;
    }
}
/** The most characters a segment's name can have, counted after trimming. */
exports.MAX_NAME_LENGTH = 191;
/** A segment's name as a request gives it: trimmed, not empty, and not too long. */
exports.SegmentName = zod_1.z
    .string({ error: 'Name must be a string' })
    .trim()
    .min(1, { error: 'Name cannot be empty' })
    .refine((name) => [...name].length <= exports.MAX_NAME_LENGTH, {
    error: `Name cannot be longer than ${exports.MAX_NAME_LENGTH} characters`,
})
    .brand('SegmentName');
/** A name as names are compared: ignoring case and surrounding whitespace. */
const normalizeName = (name) => name.trim().toLowerCase();
exports.normalizeName = normalizeName;
/** The most bytes a segment's filter can have, which is what the table's text column holds. */
exports.MAX_FILTER_BYTES = 65535;
// Only plain objects and arrays are walked. A RegExp or a Date is a value and stays as it is.
function isPlainObject(value) {
    return (typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null));
}
/** Whether a parsed filter names a segment anywhere. */
function namesSegment(filter) {
    return (0, filters_1.statementsIn)(filter).some(({ key }) => key === exports.SEGMENT_KEY);
}
/** Whether `filter` is filter text that names a segment. Text that doesn't parse names none. */
function filterNamesSegment(filter) {
    try {
        return namesSegment((0, filters_1.parseFilter)(filter));
    }
    catch {
        return false;
    }
}
const ValidSegmentFilter = zod_1.z
    .custom()
    .brand('ValidSegmentFilter');
/**
 * The NQL filter that selects a segment's members, as a request gives it and an import reads it:
 * text that isn't empty and fits the column. It isn't checked against the members' fields, so
 * any filter Admin can save is accepted.
 */
exports.SegmentFilter = zod_1.z.codec(zod_1.z
    .string({ error: 'Filter must be a string' })
    .min(1, { error: 'Filter cannot be empty' })
    .refine((0, text_1.maxBytes)(exports.MAX_FILTER_BYTES), {
    error: `Filter cannot be longer than ${exports.MAX_FILTER_BYTES} bytes`,
}), ValidSegmentFilter, {
    decode: (text, payload) => {
        let condition;
        try {
            condition = (0, filters_1.parseCondition)(text);
        }
        catch {
            payload.issues.push({
                code: 'custom',
                input: text,
                message: "A segment's filter is not valid NQL.",
            });
            return zod_1.z.NEVER;
        }
        // A segment's filter can't name a segment, so a filter is expanded once and never recurses
        if (namesSegment(condition.node)) {
            payload.issues.push({
                code: 'custom',
                input: text,
                message: "A segment's filter cannot name another segment.",
            });
            return zod_1.z.NEVER;
        }
        try {
            (0, filters_1.never)(filters_1.WITHHELD_FIELDS)(condition.node, {});
        }
        catch {
            payload.issues.push({
                code: 'custom',
                input: text,
                message: `A segment's filter cannot filter by ${filters_1.WITHHELD_FIELDS.join(', ')}.`,
            });
            return zod_1.z.NEVER;
        }
        return { text, condition };
    },
    encode: (filter) => filter.text,
});
/**
 * The staff user who made a change in a segment's history. The name is null once the user has
 * been deleted.
 */
const HistoryActor = zod_1.z.object({ id: zod_1.z.string(), name: zod_1.z.string().nullable() });
/** The actions History records for a segment that a segment's history lists. */
exports.SEGMENT_HISTORY_EVENTS = [
    'added',
    'edited',
];
/**
 * An action History records for a segment: its addition, or an edit of its name or of its filter,
 * which are one entry each even when one edit changes both.
 */
exports.SegmentHistoryEntry = zod_1.z.object({
    id: zod_1.z.string(),
    event: zod_1.z.enum(exports.SEGMENT_HISTORY_EVENTS),
    actor: HistoryActor,
    created_at: zod_1.z.date(),
});
exports.SegmentUsagePost = zod_1.z.object({
    id: zod_1.z.string(),
    title: zod_1.z.string(),
    status: zod_1.z.string(),
    published_at: zod_1.z.date().nullable(),
});
exports.SegmentUsage = zod_1.z.object({ posts: zod_1.z.array(exports.SegmentUsagePost) });
/** A named filter over members. */
exports.SegmentData = zod_1.z.object({
    id: zod_1.z.string(),
    name: zod_1.z.string({ error: 'Name must be a string' }),
    slug: zod_1.z.string({ error: 'Slug must be a string' }),
    filter: zod_1.z.string({ error: 'Filter must be a string' }),
    /**
     * When the segment was added, to the second. A segment moved from the saved views setting has
     * the time the migration that moved it ran, as the setting held no time for a view.
     */
    created_at: zod_1.z.date(),
    /**
     * When the segment was last edited, to the second. It is `created_at` until the segment is
     * first edited, so a segment has been edited when this is later than `created_at`. This is when
     * its name or its filter last changed.
     */
    updated_at: zod_1.z.date(),
    history: zod_1.z.array(exports.SegmentHistoryEntry).optional(),
    usage: exports.SegmentUsage.optional(),
});
exports.Segment = exports.SegmentData.omit({ history: true, usage: true }).extend({
    id: exports.SegmentId,
    name: exports.SegmentName,
    slug: exports.SegmentSlug,
    filter: exports.SegmentFilter,
});
function decodeOrReject(schema, data, stored) {
    const result = zod_1.z.safeDecode(schema, data);
    if (result.success) {
        return result.data;
    }
    const [issue] = result.error.issues;
    throw new errors_1.default.ValidationError({
        message: issue.message,
        property: issue.path.join('.'),
        context: stored && `Segment: ${stored.slug}`,
    });
}
/** What a read of a segment can include with it, by the name a request's `include` gives. */
exports.SEGMENT_INCLUSIONS = ['history', 'usage'];
exports.SEGMENT_LIST_INCLUSIONS = ['usage'];
