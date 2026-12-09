"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Linking existing emails and related posts to the default newsletter');
    // Get the default newsletter
    // Note we intentionally use the default newsletter slug instead of the usual orderBy logic
    let newsletter = await knex('newsletters')
        .where('slug', 'default-newsletter')
        .first('id', 'slug');
    if (!newsletter) {
        // Fall back to orderBy - just in case
        logging_1.default.warn(`Original default newsletter not found - using first in sort order`);
        newsletter = await knex('newsletters')
            .where('status', 'active')
            .orderBy('sort_order', 'asc')
            .orderBy('created_at', 'asc')
            .orderBy('id', 'asc')
            .first('id', 'slug');
    }
    if (!newsletter) {
        logging_1.default.error(`Newsletter not found - skipping`);
        return;
    }
    logging_1.default.info(`Assigning existing emails to newsletter ID ${newsletter.id} (${newsletter.slug})`);
    // Set newsletter ID only on posts with related email records without a newsletter assigned
    await knex('posts')
        .update('newsletter_id', newsletter.id)
        // @ts-expect-error knex typings reject a raw subquery in whereIn
        .whereIn('id', knex.raw('SELECT post_id FROM emails WHERE emails.newsletter_id IS NULL'));
    await knex('emails').update('newsletter_id', newsletter.id).whereNull('newsletter_id');
}, async function down() {
    // Not required
});
