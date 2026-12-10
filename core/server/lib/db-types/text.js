"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fitted = exports.maxBytes = void 0;
const zod_1 = require("zod");
/**
 * A check, for a schema's `refine`, that text fits a column that holds `bytes` bytes. MySQL sizes
 * a text column in bytes of UTF-8, so a limit on characters lets through text the column can't
 * hold.
 */
const maxBytes = (bytes) => (text) => Buffer.byteLength(text) <= bytes;
exports.maxBytes = maxBytes;
/**
 * Text cut to `length` characters, both when it's read and when it's written. For text that comes
 * from outside Ghost, such as from a browser or Stripe, and that nobody can shorten before Ghost
 * saves it.
 *
 * Characters are counted as Unicode code points, as MySQL's utf8mb4 columns and Ghost's length
 * validation count them. `String.prototype.slice` counts UTF-16 code units instead, and can cut an
 * emoji such as 🙂 in half. A character built from several code points, such as a flag, can still
 * be cut partway through.
 */
const fitted = (length) => {
    const cut = (text) => Array.from(text).slice(0, length).join('');
    return zod_1.z.codec(zod_1.z.string(), zod_1.z.string(), { decode: cut, encode: cut });
};
exports.fitted = fitted;
