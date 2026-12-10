"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// The migration before this one gave every segment a site already had its slug, and the segments
// service gives each segment it adds one, so every segment has a slug.
exports.default = (0, utils_1.createDropNullableMigration)('segments', 'slug');
