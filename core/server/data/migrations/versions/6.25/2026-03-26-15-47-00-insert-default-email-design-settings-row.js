"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const utils_1 = require("../../utils");
const DEFAULT_SLUG = 'default-automated-email';
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Inserting default email_design_settings row');
    const existing = await knex('email_design_settings').where({ slug: DEFAULT_SLUG }).first();
    if (existing) {
        logging_1.default.warn('Default email_design_settings row already exists, skipping');
        return;
    }
    await knex('email_design_settings').insert({
        id: new bson_objectid_1.default().toHexString(),
        slug: DEFAULT_SLUG,
        background_color: 'light',
        header_background_color: 'transparent',
        show_header_title: true,
        button_color: 'accent',
        button_corners: 'rounded',
        button_style: 'fill',
        link_color: 'accent',
        link_style: 'underline',
        body_font_category: 'sans_serif',
        title_font_category: 'sans_serif',
        title_font_weight: 'bold',
        image_corners: 'square',
        show_badge: true,
        created_at: knex.raw('current_timestamp'),
    });
}, async function down(knex) {
    logging_1.default.info('Deleting default email_design_settings row');
    await knex('email_design_settings').where({ slug: DEFAULT_SLUG }).del();
});
