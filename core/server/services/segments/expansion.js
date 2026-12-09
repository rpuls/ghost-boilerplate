"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.segmentStep = void 0;
exports.expandSegments = expandSegments;
exports.segmentSlugsIn = segmentSlugsIn;
exports.readSegmentsWith = readSegmentsWith;
const errors_1 = __importDefault(require("@tryghost/errors"));
const zod_1 = require("zod");
const filters_1 = require("../../lib/filters");
const models_1 = require("./models");
const SegmentSlugs = zod_1.z.array(zod_1.z.string()).min(1);
/**
 * The slugs a `segment` statement names, and whether a member has to be in any of them, in every
 * one, or in none.
 */
const SegmentStatement = zod_1.z.union([
    zod_1.z.string().transform((slug) => ({ slugs: [slug], match: 'any' })),
    zod_1.z
        .strictObject({ $in: SegmentSlugs })
        .transform(({ $in }) => ({ slugs: $in, match: 'any' })),
    zod_1.z
        .strictObject({ $all: SegmentSlugs })
        .transform(({ $all }) => ({ slugs: $all, match: 'every' })),
    zod_1.z
        .strictObject({ $ne: zod_1.z.string() })
        .transform(({ $ne }) => ({ slugs: [$ne], match: 'none' })),
    zod_1.z
        .strictObject({ $nin: SegmentSlugs })
        .transform(({ $nin }) => ({ slugs: $nin, match: 'none' })),
]);
const statementError = () => (0, filters_1.filterError)(errors_1.default.BadRequestError, {
    code: 'FILTER_SEGMENT_INVALID',
    message: 'Invalid segment filter.',
    context: 'A filter names a segment by its slug, as in segment:<slug>, segment:[<slug>,<slug>] for any of several, or segment:[<slug>+<slug>] for all of them, and leaves segments out as in segment:-<slug> or segment:-[<slug>,<slug>].',
    property: 'filter',
});
const notFoundError = (slugs) => (0, filters_1.filterError)(errors_1.default.ValidationError, {
    code: 'FILTER_SEGMENT_NOT_FOUND',
    message: 'Segment not found.',
    context: `No segment has the slug ${slugs.join(', ')}.`,
    property: 'filter',
});
/**
 * Parses a `segment` statement's value, with its slugs in lowercase as slugs are minted, so a
 * filter names a segment whatever the case it writes the slug in, as MySQL compares a label's
 * slug.
 */
function statementOf(value) {
    const parsed = SegmentStatement.safeParse(value);
    if (!parsed.success) {
        throw statementError();
    }
    return { ...parsed.data, slugs: parsed.data.slugs.map((slug) => slug.toLowerCase()) };
}
function slugsNamedIn(filter) {
    return (0, filters_1.statementsIn)(filter)
        .filter(({ key }) => key === models_1.SEGMENT_KEY)
        .flatMap(({ value }) => statementOf(value).slugs);
}
/** Replaces each `segment` statement in `node`, and in the filters it holds, with its segments' filters. */
function expandObject(node, definitions) {
    const conditions = [];
    const rest = {};
    for (const [key, value] of Object.entries(node)) {
        if (key === models_1.SEGMENT_KEY) {
            conditions.push(expandStatement(value, definitions));
        }
        else {
            rest[key] = expandNode(value, definitions);
        }
    }
    if (conditions.length === 0) {
        return rest;
    }
    if (Object.keys(rest).length > 0) {
        conditions.push(rest);
    }
    return conditions.length === 1 ? conditions[0] : { $and: conditions };
}
/** Replaces each `segment` statement in `node`, a filter, a list of filters or a value. */
function expandNode(node, definitions) {
    if (Array.isArray(node)) {
        return node.map((child) => expandNode(child, definitions));
    }
    if (!(0, models_1.isPlainObject)(node)) {
        return node;
    }
    return expandObject(node, definitions);
}
/** The filter that selects the members a `segment` statement names, or leaves out. */
function expandStatement(value, definitions) {
    const { slugs, match } = statementOf(value);
    const filters = slugs.map((slug) => {
        const definition = definitions.get(slug);
        if (definition === undefined) {
            throw new errors_1.default.IncorrectUsageError({
                message: `Segment ${slug} was not read before the filter was expanded.`,
            });
        }
        // A copy for each place that names a segment, so changing one copy can't change another
        return structuredClone(definition.condition.node);
    });
    if (match === 'none') {
        return { $nor: filters };
    }
    if (filters.length === 1) {
        return filters[0];
    }
    return match === 'every' ? { $and: filters } : { $or: filters };
}
/**
 * Reads the segments `filter` names from `source` and returns the filter with each `segment`
 * statement replaced by the segment's own filter. Throws a ValidationError when a text value is no
 * stored segment's slug, as a segment's id in quotes isn't, so a filter never runs without a
 * segment it names. Throws a BadRequestError for a value that isn't text, such as an unquoted
 * value the filter parser reads as a number, or an operator `segment` doesn't support.
 */
async function expandSegments(filter, source) {
    const named = slugsNamedIn(filter);
    if (named.length === 0) {
        return filter;
    }
    const unique = [...new Set(named)];
    const invalid = unique.filter((slug) => !models_1.SegmentSlug.safeParse(slug).success);
    if (invalid.length > 0) {
        throw notFoundError(invalid);
    }
    const slugs = unique.map((slug) => models_1.SegmentSlug.parse(slug));
    const found = new Map((await source(slugs)).map((segment) => [segment.slug, segment]));
    const missing = slugs.filter((slug) => !found.has(slug));
    if (missing.length > 0) {
        throw notFoundError(missing);
    }
    const definitions = new Map(slugs
        .flatMap((slug) => found.get(slug) ?? [])
        .map((segment) => [segment.slug, (0, models_1.decodeOrReject)(models_1.Segment, segment, segment).filter]));
    return expandObject(filter, definitions);
}
function segmentSlugsIn(filter) {
    if (!(0, models_1.filterNamesSegment)(filter)) {
        return [];
    }
    return [...new Set(slugsNamedIn((0, filters_1.parseFilter)(filter)))];
}
let segments;
/** Gives members filters the segments they name. Boot calls this once the segments service is ready. */
function readSegmentsWith(source) {
    segments = source;
}
/**
 * The step that puts each segment a members filter names in its place. Before boot supplies them,
 * `segment` isn't a members filter key and a filter that names a segment is rejected. Otherwise
 * the segments are read, in the query's transaction when it runs in one; see `expandSegments` for
 * the errors a filter that names them can fail with. Whether a caller may name a segment is the
 * Admin API's decision, not this step's.
 */
const segmentStep = async (filter, { transacting }) => {
    const source = segments;
    if (!source) {
        if ((0, models_1.namesSegment)(filter)) {
            throw (0, filters_1.filterError)(errors_1.default.BadRequestError, {
                code: 'FILTER_SEGMENTS_DISABLED',
                message: 'Segments cannot be used in this filter.',
                property: 'filter',
            });
        }
        return filter;
    }
    return expandSegments(filter, (slugs) => source.browse({ slugs }, transacting));
};
exports.segmentStep = segmentStep;
