"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
// Which tiers need a shipping address or a phone number moves out of the Stripe Checkout
// settings, into tier requirements, and the ports their answers come back through are renamed
// under `checkout.`. Collection is behind the private `stripeCheckoutCollection` flag, so its
// settings are discarded rather than moved: shipping and the phone number read as off until a
// publisher turns them on again. Their own columns go with the migrations that drop them. The
// tax ID keeps its settings, as it stays a Stripe Checkout setting. Discarded settings can't be
// put back, so rolling back leaves them off too.
// The ports' names before the rename, pinned as they stood when this was written.
const COLLECTED_PORTS = ['shipping_address', 'shipping_name', 'phone'];
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const bindings = await knex('members_metafield_bindings')
        .whereIn('port', COLLECTED_PORTS)
        .del();
    const tiers = await knex('stripe_checkout_config_tiers')
        .whereIn('section', ['shipping', 'phone'])
        .del();
    logging_1.default.info(`Discarded Stripe Checkout collection settings: ${bindings} bindings and ${tiers} tier rows`);
}, async function down() {
    logging_1.default.info('Not restoring discarded Stripe Checkout collection settings');
});
