"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('stripe_checkout_config', 'shipping', {
    type: 'text',
    maxlength: 65535,
    nullable: true,
});
