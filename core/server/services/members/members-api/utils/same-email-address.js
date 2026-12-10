"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isSameEmailAddress = isSameEmailAddress;
/**
 * Whether two email addresses are the same address, ignoring ASCII case only.
 *
 * Member lookups by email run under the database collation, which on MySQL also treats
 * accented letters as their base letter and `ß` as `ss`. Those spellings are different
 * mailboxes, so a member found by a lookup is only that address's member when this holds.
 *
 * Only ASCII letters are folded: `toLowerCase()` also folds some non-ASCII letters into
 * ASCII (KELVIN SIGN `K` becomes `k`), and locale-aware comparison ignores characters
 * such as soft hyphens and zero-width spaces, so either would match different mailboxes.
 */
function isSameEmailAddress(a, b) {
    return typeof a === 'string' && typeof b === 'string' && asciiLower(a) === asciiLower(b);
}
function asciiLower(s) {
    return s.replace(/[A-Z]/g, (ch) => ch.toLowerCase());
}
