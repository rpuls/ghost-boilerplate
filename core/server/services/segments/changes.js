"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SegmentDeleted = exports.SegmentEdited = exports.SegmentAdded = void 0;
const changes_1 = require("../../lib/changes");
/** A segment was added after the others. */
class SegmentAdded extends (0, changes_1.Added)('SegmentAdded') {
}
exports.SegmentAdded = SegmentAdded;
/** A segment's name, its filter, or both changed. Its id and its slug stay the same. */
class SegmentEdited extends (0, changes_1.Edited)('SegmentEdited') {
}
exports.SegmentEdited = SegmentEdited;
/** A segment was deleted. */
class SegmentDeleted extends (0, changes_1.Deleted)('SegmentDeleted') {
}
exports.SegmentDeleted = SegmentDeleted;
