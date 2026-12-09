"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.asSavedMemberView = exports.SavedMemberView = exports.segmentKey = void 0;
exports.segmentsInRows = segmentsInRows;
exports.savedViewsIn = savedViewsIn;
const zod_1 = require("zod");
const models_1 = require("./models");
// Versions of Ghost from before segments had a table stored each segment as an entry of the
// `shared_views` setting: a saved view of the members list with a filter, beside the posts
// list's saved views. A site export from one of those versions holds its segments in that form,
// and an export from this version holds them in that form as well as in the segments table, so
// that those versions can import it. This is what such an entry is, for the export and the
// import to share.
/**
 * A segment as an export holds one. A row of the segments table has the slug the segment had on
 * the site it was exported from, which an import keeps when it is free; a saved member view in
 * the setting has none.
 */
const ExportedSegment = zod_1.z.object({
    name: zod_1.z.string(),
    filter: zod_1.z.string(),
    // A slug that isn't text is left out rather than leaving the segment out.
    slug: zod_1.z.string().optional().catch(undefined),
});
/**
 * A key two segments share when an export and an import count them as one segment: the same
 * filter under the same name, as names are compared. Two segments can have one filter under
 * different names, and those are two segments.
 */
const segmentKey = ({ name, filter }) => JSON.stringify([(0, models_1.normalizeName)(name), filter]);
exports.segmentKey = segmentKey;
/** A row of the segments table in an export. */
const ExportedRow = ExportedSegment.extend({ sort_order: zod_1.z.number().catch(0) });
/** The segments among the rows of an export's `segments` table, in their order. */
function segmentsInRows(rows) {
    return rows
        .flatMap((row) => ExportedRow.safeParse(row).data ?? [])
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((row) => ExportedSegment.parse(row));
}
/**
 * An entry of the setting that is a segment: a saved view of the members list with a name and a
 * filter. It reads as the segment it holds. Any other entry of the setting is not one: the posts
 * list's views, a member view without a filter, and anything that can't be read as a view.
 */
exports.SavedMemberView = zod_1.z
    .object({
    route: zod_1.z.literal('members'),
    name: zod_1.z.string(),
    color: zod_1.z.string().optional(),
    icon: zod_1.z.string().optional(),
    filter: zod_1.z.object({ filter: zod_1.z.string().min(1) }).catchall(zod_1.z.string().nullable()),
})
    .transform(({ name, filter }) => ({ name, filter: filter.filter }));
/** `segment` as an entry of the setting. */
const asSavedMemberView = ({ name, filter }) => ({
    name,
    route: 'members',
    filter: { filter },
});
exports.asSavedMemberView = asSavedMemberView;
/** What the setting's value holds as JSON: a list holds the entries, `null` and `{}` hold none. */
const StoredViews = zod_1.z.union([zod_1.z.array(zod_1.z.unknown()), zod_1.z.null(), zod_1.z.record(zod_1.z.string(), zod_1.z.never())]);
/**
 * The entries a value of the setting holds, or undefined when the value can't be read as
 * entries. A value that is missing, NULL, empty text, `null` or `{}` holds none.
 */
function savedViewsIn(value) {
    if (value === undefined || value === null || value === '') {
        return [];
    }
    if (typeof value !== 'string') {
        return undefined;
    }
    let json;
    try {
        json = JSON.parse(value);
    }
    catch {
        return undefined;
    }
    const views = StoredViews.safeParse(json);
    if (!views.success) {
        return undefined;
    }
    return Array.isArray(views.data) ? views.data : [];
}
