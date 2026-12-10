"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addTable)('tier_requirement_tiers', {
    requirement: {
        type: 'string',
        maxlength: 50,
        nullable: false,
        references: 'tier_requirements.requirement',
        cascadeDelete: true,
    },
    product_id: {
        type: 'string',
        maxlength: 24,
        nullable: false,
        references: 'products.id',
        cascadeDelete: true,
    },
    '@@PRIMARY_KEY@@': ['requirement', 'product_id'],
});
