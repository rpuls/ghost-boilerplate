"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// The migration before this one gave every segment that had never been renamed an `updated_at`,
// and the segments service gives each segment it adds one, so every segment has an `updated_at`.
exports.default = (0, utils_1.createDropNullableMigration)('segments', 'updated_at');
