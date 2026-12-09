"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// Column order matters: rate-limiter-flexible inserts positionally as (key, points, expire)
exports.default = (0, utils_1.addTable)('rate_limits', {
    key: { type: 'string', maxlength: 191, nullable: false, primary: true },
    points: { type: 'integer', nullable: false, defaultTo: 0 },
    expire: { type: 'bigInteger', nullable: true },
    '@@INDEXES@@': [['expire']],
});
