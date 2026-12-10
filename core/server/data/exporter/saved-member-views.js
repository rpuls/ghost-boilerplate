"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.withSegmentsAsSavedViews = withSegmentsAsSavedViews;
const zod_1 = require("zod");
const saved_member_views_1 = require("../../services/segments/saved-member-views");
// Versions of Ghost from before segments had a table import a site's saved member views from
// the `shared_views` setting, and ignore the `segments` table of an export. An export holds
// each segment in both places, so that those versions import the segments too. The importer of
// this version reads a segment it finds in both places once.
const SETTING = 'shared_views';
/** The most bytes of the setting's value that a version of Ghost stores. */
const VALUE_BYTES = 65535;
/** The row of the saved views setting among an export's settings. Its other fields are kept. */
const SavedViewsSetting = zod_1.z.looseObject({
    key: zod_1.z.literal(SETTING),
    value: zod_1.z.string().nullable(),
});
/**
 * The value of the saved views setting with each of `segments` added as a saved member view,
 * after the views the value holds and in the segments' order. A segment the value already holds
 * as a view, under the same name, is not added again. The value is returned as it is when it
 * can't be read as views, or when the result would be longer than an older version stores.
 */
function withSegments(value, segments) {
    const views = (0, saved_member_views_1.savedViewsIn)(value);
    if (!views) {
        return value;
    }
    const held = new Set(views.flatMap((view) => saved_member_views_1.SavedMemberView.safeParse(view).data ?? []).map(saved_member_views_1.segmentKey));
    const added = (0, saved_member_views_1.segmentsInRows)(segments)
        .filter((segment) => !held.has((0, saved_member_views_1.segmentKey)(segment)))
        .map(saved_member_views_1.asSavedMemberView);
    if (added.length === 0) {
        return value;
    }
    const next = JSON.stringify([...views, ...added]);
    return Buffer.byteLength(next) > VALUE_BYTES ? value : next;
}
/**
 * An export's `settings` rows, with the rows of its `segments` table added to the saved views
 * setting as saved member views.
 */
function withSegmentsAsSavedViews(settings, segments) {
    return settings.map((row) => {
        const setting = SavedViewsSetting.safeParse(row);
        return setting.success
            ? { ...setting.data, value: withSegments(setting.data.value, segments) }
            : row;
    });
}
