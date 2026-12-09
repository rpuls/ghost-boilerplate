"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.slugPattern = slugPattern;
exports.isSlug = isSlug;
exports.slugSchema = slugSchema;
exports.mintSlug = mintSlug;
exports.withRoomForNumber = withRoomForNumber;
exports.numberedSlugs = numberedSlugs;
const string_1 = require("@tryghost/string");
const unidecode_1 = __importDefault(require("unidecode"));
const zod_1 = require("zod");
/**
 * The format of a slug with `separator`, as the source of a regular expression: words of
 * lowercase ASCII letters and digits, joined by single separators, with none at either end. It
 * is the one definition of the format: the guard, the schema and a slug column's database pattern
 * all come from it. Neither separator means anything in a regular expression outside a class.
 */
function slugPattern(separator) {
    return `^[a-z0-9]+(${separator}[a-z0-9]+)*$`;
}
/** The format of a slug, for each separator. */
const FORMATS = {
    _: new RegExp(slugPattern('_')),
    '-': new RegExp(slugPattern('-')),
};
/** Whether `value` is a slug with `separator`, in the format `slugPattern` gives. */
function isSlug(value, separator) {
    return FORMATS[separator].test(value);
}
/** Every separator at either end of a slug, for each separator. */
const SEPARATORS_AT_ENDS = { _: /^_+|_+$/g, '-': /^-+|-+$/g };
/** Every separator at the end of a slug, for each separator. */
const SEPARATORS_AT_END = { _: /_+$/, '-': /-+$/ };
/** The word for each separator, as an error message names it. */
const SEPARATOR_WORDS = { _: 'underscores', '-': 'hyphens' };
/**
 * A schema that reads a string from outside, such as a filter's value, an import file's slug or a
 * request's body, as a slug with `separator`: in the format a minted slug has, or else an issue
 * that says what `noun`, the name the caller gives the slug, such as "Slug", can contain.
 */
function slugSchema(separator, noun) {
    return zod_1.z.string().pipe(zod_1.z.custom((value) => typeof value === 'string' && isSlug(value, separator), {
        error: `${noun} can only contain lowercase letters and digits, in words joined by single ${SEPARATOR_WORDS[separator]}`,
    }));
}
/**
 * The slug minted from `name`: transliterated to ASCII, without invisible characters, in
 * lowercase, with apostrophes dropped so that a possessive reads as one word, and with each run
 * of characters other than letters and digits replaced by one `separator`. Runs collapse and the
 * ends are trimmed, so what is left is a slug unless it is empty. Undefined when `name` has no
 * letter or digit once transliterated, and the caller decides what to do about that.
 */
function mintSlug(name, separator) {
    const minted = (0, unidecode_1.default)((0, string_1.stripInvisibleChars)(name))
        .toLowerCase()
        .replace(/'/g, '')
        .replace(/[^a-z0-9]+/g, separator)
        .replace(SEPARATORS_AT_ENDS[separator], '');
    return isSlug(minted, separator) ? minted : undefined;
}
/**
 * `base` cut short enough that the separator and the highest number still fit within
 * `maxLength`. A cut can land on a separator, and a slug never ends with one, so a separator left
 * at the end is removed too. What is left is a slug, as `base` starts with a letter or a digit,
 * whenever `maxLength` leaves room for more than the number. When it doesn't, `base` is returned
 * as it is: longer than asked, but still a slug.
 */
function withRoomForNumber(base, { separator, maxLength, lastNumber }) {
    const fitted = base
        .slice(0, maxLength - (String(lastNumber).length + 1))
        .replace(SEPARATORS_AT_END[separator], '');
    return isSlug(fitted, separator) ? fitted : base;
}
/**
 * The slugs `numbering` gives `base`, in order: `base` cut by `withRoomForNumber`, then that with
 * the separator and 2, 3 and so on, up to the highest number. A slug followed by a separator and
 * digits is a slug, so every one passes the guard; one that didn't would be left out. Each is
 * made when it is asked for, so a caller that takes the first free one makes no more than it
 * needs.
 */
function* numberedSlugs(base, numbering) {
    const fitted = withRoomForNumber(base, numbering);
    yield fitted;
    for (let number = 2; number <= numbering.lastNumber; number += 1) {
        const numbered = `${fitted}${numbering.separator}${number}`;
        if (isSlug(numbered, numbering.separator)) {
            yield numbered;
        }
    }
}
