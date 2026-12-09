"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
// @ts-expect-error untyped JS module
const lexical_1 = __importDefault(require("../../../../lib/lexical"));
const kg_converters_1 = require("@tryghost/kg-converters");
// @ts-expect-error package ships no types
const html_to_plaintext_1 = __importDefault(require("@tryghost/html-to-plaintext"));
exports.default = (0, utils_1.createIrreversibleMigration)(async (knex) => {
    logging_1.default.info(`Starting regeneration of posts HTML`);
    await knex.transaction(async (trx) => {
        // get list of posts ids, use .forUpdate to lock rows until the transaction is finished
        const postIdRows = await knex('posts')
            .transacting(trx)
            .forUpdate()
            .select('id')
            .where('mobiledoc', 'like', '%["video%')
            .orWhere('mobiledoc', 'like', '%["product%');
        logging_1.default.info(`Updating HTML for ${postIdRows.length} posts`);
        // transform each post individually to avoid dumping all posts into memory and
        // pushing all queries into the query builder buffer in parallel
        // https://stackoverflow.com/questions/54105280/how-to-loop-through-multi-line-sql-query-and-use-them-in-knex-transactions
        // eslint-disable-next-line no-restricted-syntax
        for (const postIdRow of postIdRows) {
            const { id } = postIdRow;
            const [post] = await knex('posts')
                .transacting(trx)
                .where({ id })
                .select('mobiledoc', 'html', 'plaintext');
            let mobiledoc;
            try {
                mobiledoc = JSON.parse(post.mobiledoc || null);
                if (!mobiledoc) {
                    logging_1.default.warn(`No mobiledoc for ${id}. Skipping.`);
                    continue;
                }
            }
            catch (err) {
                logging_1.default.warn(`Invalid JSON structure for ${id}. Skipping`);
                continue;
            }
            const html = await lexical_1.default.render((0, kg_converters_1.mobiledocToLexical)(post.mobiledoc));
            const updatedAttrs = {
                html,
            };
            if (html !== post.html || !post.plaintext) {
                const plaintext = html_to_plaintext_1.default.excerpt(html);
                if (plaintext !== post.plaintext) {
                    updatedAttrs.plaintext = plaintext;
                }
            }
            await knex('posts').transacting(trx).where({ id }).update(updatedAttrs);
        }
        return 'transaction complete';
    });
    logging_1.default.info('Finished regeneration of posts HTML');
});
