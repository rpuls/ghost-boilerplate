"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addTable)('posts_segments', {
    post_id: {
        type: 'string',
        maxlength: 24,
        nullable: false,
        references: 'posts.id',
        cascadeDelete: true,
    },
    segment_slug: {
        type: 'string',
        maxlength: 191,
        nullable: false,
        references: 'segments.slug',
    },
    '@@PRIMARY_KEY@@': ['post_id', 'segment_slug'],
});
