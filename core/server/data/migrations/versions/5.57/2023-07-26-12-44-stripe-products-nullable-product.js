"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// We need to disable foreign key checks because if MySQL is missing the STRICT_TRANS_TABLES mode, we cannot revert the migration
exports.default = (0, utils_1.createSetNullableMigration)('stripe_products', 'product_id', {
    disableForeignKeyChecks: true,
});
