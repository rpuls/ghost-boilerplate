"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.slugsForName = slugsForName;
const slug_1 = require("../../lib/slug");
const models_1 = require("./models");
// A segment's slug is minted from its name when the segment is added, as a custom field's key is
// minted from the field's name, with a hyphen between its words where a key has an underscore.
// Where two names mint the same slug, the second segment's slug gets `-2`, the third's `-3`, and
// so on. The slug minting module gives slugs in the format, so a slug is held here only to the
// segments' own rule: a filter reads it back as itself.
/** What a slug's base is minted from when the name mints nothing a filter can name. */
const FALLBACK = 'segment';
/**
 * A minted base leaves room for `-<n>`, with n up to the highest number, so that even the longest
 * minted slug fits the column.
 */
const NUMBERING = { separator: '-', maxLength: models_1.MAX_SLUG_LENGTH, lastNumber: 1000 };
/** `slug` cut to leave room for a number, when a filter reads that back as itself. */
function readableBase(slug) {
    const base = slug === undefined ? undefined : (0, slug_1.withRoomForNumber)(slug, NUMBERING);
    return base !== undefined && (0, models_1.readsBackInFilter)(base) ? base : undefined;
}
/**
 * The base of the slugs minted from `name`: what the name mints, when a filter reads it back;
 * `segment-` followed by what the name mints, when the filter parser reads that as something
 * else, such as `2024` or `null`; and `segment` when the name mints nothing, such as a name of
 * emoji. Undefined only if even `segment` weren't one a filter can name.
 */
function slugBase(name) {
    const minted = (0, slug_1.mintSlug)(name, '-');
    if (minted === undefined) {
        return readableBase((0, slug_1.mintSlug)(FALLBACK, '-'));
    }
    return (readableBase(minted) ??
        readableBase((0, slug_1.mintSlug)(`${FALLBACK} ${minted}`, '-')) ??
        readableBase((0, slug_1.mintSlug)(FALLBACK, '-')));
}
/**
 * The slugs a segment named `name` can be given, in order, leaving out those in `taken`: the base
 * minted from the name, then the base with `-2`, `-3` and so on, each one a filter reads back.
 * Each is made when it is asked for, and `taken` is read then.
 */
function* slugsForName(name, taken) {
    const base = slugBase(name);
    if (base === undefined) {
        return;
    }
    for (const slug of (0, slug_1.numberedSlugs)(base, NUMBERING)) {
        if (!taken.has(slug) && (0, models_1.readsBackInFilter)(slug)) {
            yield slug;
        }
    }
}
