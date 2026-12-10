"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SegmentNotFoundError = exports.NoFreeSlugError = exports.SlugUnusableError = exports.SlugTakenError = exports.SlugRejectedError = exports.SegmentInUseError = exports.OrderOutOfDateError = exports.SlugChangedError = exports.NameTakenError = exports.SegmentError = void 0;
const errors_1 = __importDefault(require("@tryghost/errors"));
// The errors the segments service rejects a change to a segment with. Each is a ValidationError,
// which the API answers with a 422 that names the field at fault and gives the error's code, and
// records why the change was rejected on the command's span. A caller that goes on after a
// rejection, as the import does, tells them apart by their class.
/**
 * A change to a segment that the service rejected. It wrote nothing, so a caller's transaction
 * can go on after it.
 */
class SegmentError extends errors_1.default.ValidationError {
}
exports.SegmentError = SegmentError;
/**
 * Another segment has the name, as the service compares names or as the database's collation
 * does.
 */
class NameTakenError extends SegmentError {
    reason = 'name_taken';
    code = 'SEGMENT_NAME_TAKEN';
    constructor() {
        super({ message: 'A segment with this name already exists', property: 'name' });
    }
}
exports.NameTakenError = NameTakenError;
/** A change gives a slug other than the segment's own, and a segment's slug can't change. */
class SlugChangedError extends SegmentError {
    reason = 'slug_changed';
    code = 'SEGMENT_SLUG_CHANGED';
    constructor() {
        super({ message: "A segment's slug cannot be changed", property: 'slug' });
    }
}
exports.SlugChangedError = SlugChangedError;
class OrderOutOfDateError extends SegmentError {
    reason = 'order_out_of_date';
    code = 'SEGMENT_ORDER_OUT_OF_DATE';
    constructor() {
        super({
            message: 'The order must name every segment exactly once. Reload and try again.',
            property: 'id',
        });
    }
}
exports.OrderOutOfDateError = OrderOutOfDateError;
class SegmentInUseError extends SegmentError {
    reason = 'in_use';
    code = 'SEGMENT_IN_USE';
    constructor() {
        super({
            message: 'A segment that a post is waiting to be emailed to cannot be deleted.',
            context: "A post's email that has not been sent yet names this segment. Unschedule the post, or wait until its email is sent, then delete the segment.",
            property: 'id',
        });
    }
}
exports.SegmentInUseError = SegmentInUseError;
/** A new segment can't have the slug it was given, or no slug could be minted for it. */
class SlugRejectedError extends SegmentError {
    constructor(message) {
        super({ message, property: 'slug' });
    }
}
exports.SlugRejectedError = SlugRejectedError;
/** Another segment has the slug a new segment was given. */
class SlugTakenError extends SlugRejectedError {
    reason = 'slug_taken';
    code = 'SEGMENT_SLUG_TAKEN';
    constructor() {
        super('A segment with this slug already exists');
    }
}
exports.SlugTakenError = SlugTakenError;
/**
 * A filter can't name a segment by the slug a new segment was given: the filter parser reads that
 * slug, without quotes, as something else.
 */
class SlugUnusableError extends SlugRejectedError {
    reason = 'slug_unusable';
    code = 'SEGMENT_SLUG_UNUSABLE';
    constructor() {
        super("A filter can't name a segment by this slug, as it reads the slug as something else, such as a number or a date");
    }
}
exports.SlugUnusableError = SlugUnusableError;
/**
 * Every slug minted from a new segment's name is taken. That needs as many other segments whose
 * names mint the same slug as there are numbers a slug can be given.
 */
class NoFreeSlugError extends SlugRejectedError {
    reason = 'no_free_slug';
    code = 'SEGMENT_NO_FREE_SLUG';
    constructor() {
        super('Could not mint a unique slug for this segment.');
    }
}
exports.NoFreeSlugError = NoFreeSlugError;
// The errors a read of a segment fails with, which a caller tells apart by their class. A change
// to a segment that doesn't exist fails with SegmentNotFoundError too.
/** No segment has the id a read or a change gives. */
class SegmentNotFoundError extends errors_1.default.NotFoundError {
    reason = 'not_found';
    constructor() {
        super({ message: 'Segment not found.' });
    }
}
exports.SegmentNotFoundError = SegmentNotFoundError;
