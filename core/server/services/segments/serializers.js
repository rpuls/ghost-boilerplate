"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toSegmentsResponse = exports.SegmentOrderBody = exports.SegmentEditBody = exports.NewSegmentBody = exports.SegmentBrowseOptions = exports.SegmentReadOptions = exports.SegmentRoute = void 0;
const zod_1 = require("zod");
const object_id_1 = require("../../lib/db-types/object-id");
const models_1 = require("./models");
const service_1 = require("./service");
/** The segment a route names. A malformed id is rejected rather than looked up. */
exports.SegmentRoute = zod_1.z.object({ id: object_id_1.ObjectIdSchema });
function included(include, allowed) {
    const names = include?.split(',').map((name) => name.trim().toLowerCase()) ?? [];
    return allowed.filter((inclusion) => names.includes(inclusion));
}
/**
 * A read of the segment a route names. `include=history` adds the segment's history, as it does
 * to a read of an app installation, `include=usage` adds the posts bound to the segment, and any
 * other include is ignored.
 */
exports.SegmentReadOptions = exports.SegmentRoute.extend({ include: zod_1.z.string().optional() }).transform(({ id, include }) => ({ id, include: included(include, models_1.SEGMENT_INCLUSIONS) }));
exports.SegmentBrowseOptions = zod_1.z
    .object({ include: zod_1.z.string().optional() })
    .transform(({ include }) => ({ include: included(include, models_1.SEGMENT_LIST_INCLUSIONS) }));
// A request can send a segment back as the API returned it, so the fields the server sets are
// accepted and dropped. Any other field the schema doesn't name is rejected. A field added to a
// segment that a request can't give fails to compile here until it is listed.
const readOnlyFields = {
    id: zod_1.z.string().optional(),
    created_at: zod_1.z.string().optional(),
    updated_at: zod_1.z.string().optional(),
    history: zod_1.z.array(zod_1.z.unknown()).optional(),
    usage: zod_1.z.unknown().optional(),
};
/** A new segment as a request sends it. Without a slug, the service mints one from the name. */
exports.NewSegmentBody = zod_1.z
    .strictObject({ ...readOnlyFields, ...service_1.NewSegment.shape })
    .transform(({ name, slug, filter }) => ({ name, slug, filter }));
/**
 * A change to a segment as a request sends it. The name and the filter are each optional, and a
 * change that gives neither changes nothing. It can give the segment's own slug back, and the
 * service rejects any other.
 */
exports.SegmentEditBody = zod_1.z
    .strictObject({ ...readOnlyFields, ...service_1.SegmentEdit.shape })
    .transform(({ name, slug, filter }) => ({ name, slug, filter }));
// Only each segment's id is read, so segments can be sent back as the API returns them.
exports.SegmentOrderBody = zod_1.z
    .object({ segments: zod_1.z.array(zod_1.z.object({ id: zod_1.z.string({ error: 'Id must be a string' }) })) })
    .transform(({ segments }) => segments.map(({ id }) => id));
const HistoryEntryResource = zod_1.z.object({
    id: zod_1.z.string(),
    event: zod_1.z.string(),
    actor: zod_1.z.object({ id: zod_1.z.string(), name: zod_1.z.string().nullable() }),
    created_at: zod_1.z.date(),
});
const UsagePostResource = zod_1.z.object({
    id: zod_1.z.string(),
    title: zod_1.z.string(),
    status: zod_1.z.string(),
    published_at: zod_1.z.date().nullable(),
});
const UsageResource = zod_1.z.object({
    posts: zod_1.z.array(UsagePostResource),
});
// Names every field of a segment, so a field added to a segment fails to compile here until the
// response says whether to return it.
const SegmentResource = zod_1.z.object({
    id: zod_1.z.string(),
    name: zod_1.z.string(),
    slug: zod_1.z.string(),
    filter: zod_1.z.string(),
    // Each is sent as an ISO 8601 time in UTC, as other resources' times are.
    created_at: zod_1.z.date(),
    updated_at: zod_1.z.date(),
    history: zod_1.z.array(HistoryEntryResource).optional(),
    usage: UsageResource.optional(),
});
const SegmentsResponse = zod_1.z.object({ segments: zod_1.z.array(SegmentResource) });
exports.toSegmentsResponse = zod_1.z
    .array(models_1.SegmentData)
    .transform((segments) => ({ segments }))
    .pipe(SegmentsResponse);
