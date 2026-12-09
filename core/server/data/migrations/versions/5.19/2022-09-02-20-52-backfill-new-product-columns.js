"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const rows = await knex('products as t') // eslint-disable-line no-restricted-syntax
        .select('t.id as id', 'mp.amount as monthly_price', 'yp.amount as yearly_price', knex.raw('coalesce(yp.currency, mp.currency) as currency'))
        .leftJoin('stripe_prices AS mp', 't.monthly_price_id', 'mp.id')
        .leftJoin('stripe_prices AS yp', 't.yearly_price_id', 'yp.id')
        .where('t.type', 'paid');
    if (!rows.length) {
        logging_1.default.info('Did not find any active paid Tiers');
        return;
    }
    else {
        logging_1.default.info(`Updating ${rows.length} Tiers with price and currency information`);
    }
    // eslint-disable-next-line no-restricted-syntax
    for (const row of rows) {
        await knex('products').update(row).where('id', row.id);
    }
}, async function down(knex) {
    logging_1.default.info('Removing currency and price information for all tiers');
    await knex('products').update({
        currency: null,
        monthly_price: null,
        yearly_price: null,
    });
});
