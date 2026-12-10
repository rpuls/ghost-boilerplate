"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dateMin = void 0;
/** The earliest of the given dates, or `null` if there are none. */
const dateMin = (...dates) => dates.reduce((min, date) => (date && (!min || date < min) ? date : min), null);
exports.dateMin = dateMin;
