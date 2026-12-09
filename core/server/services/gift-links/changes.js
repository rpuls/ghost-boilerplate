"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GiftLinksRemoved = exports.GiftLinkRemoved = exports.GiftLinkReset = exports.GiftLinkAdded = void 0;
const changes_1 = require("../../lib/changes");
// A link belongs to its post, and gift links never adds or deletes a post, so every change is an
// edit of a post: the post as the service knows it, before and after. The change's name says
// what happened to its link.
/** A post that had no live link was given one. */
class GiftLinkAdded extends (0, changes_1.Edited)('GiftLinkAdded') {
}
exports.GiftLinkAdded = GiftLinkAdded;
/** A post's live link was replaced with a new one. */
class GiftLinkReset extends (0, changes_1.Edited)('GiftLinkReset') {
}
exports.GiftLinkReset = GiftLinkReset;
/** A post's live link was removed, as one of every post's. */
class GiftLinkRemoved extends (0, changes_1.Edited)('GiftLinkRemoved') {
}
exports.GiftLinkRemoved = GiftLinkRemoved;
/** Every post's live link was removed at once. `changes` holds the edit to each post. */
class GiftLinksRemoved extends (0, changes_1.Batch)('GiftLinksRemoved') {
}
exports.GiftLinksRemoved = GiftLinksRemoved;
