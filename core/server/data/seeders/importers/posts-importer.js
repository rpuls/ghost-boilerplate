"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const faker_1 = require("@faker-js/faker");
const string_1 = require("@tryghost/string");
const random_1 = require("../utils/random");
const table_importer_1 = require("./table-importer");
const date_1 = require("../../../lib/db-types/date");
class PostsImporter extends table_importer_1.TableImporter {
    static table = 'posts';
    static dependencies = ['newsletters'];
    defaultQuantity = faker_1.faker.number.int({
        min: 80,
        max: 120,
    });
    type = 'post';
    constructor(knex, transaction) {
        super(PostsImporter.table, knex, transaction);
    }
    async import(quantity = this.defaultQuantity) {
        this.newsletters = await this.transaction
            .select('id')
            .from('newsletters')
            .orderBy('sort_order');
        await super.import(quantity);
    }
    generate() {
        const title = faker_1.faker.lorem.sentence();
        const content = faker_1.faker.lorem
            .paragraphs(faker_1.faker.number.int({
            min: 3,
            max: 10,
        }))
            .split('\n');
        const twoYearsAgo = new Date();
        twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
        const twoWeeksFromNow = new Date();
        twoWeeksFromNow.setDate(twoWeeksFromNow.getDate() + 14);
        const timestamp = faker_1.faker.date.between({ from: twoYearsAgo, to: twoWeeksFromNow });
        const currentTime = new Date();
        let status = 'published';
        if (timestamp > currentTime) {
            status = 'scheduled';
        }
        if ((0, random_1.luck)(5)) {
            status = 'draft';
        }
        if (this.type === 'page') {
            status = 'published';
        }
        const id = this.fastFakeObjectId();
        const visibility = (0, random_1.luck)(85) ? 'paid' : (0, random_1.luck)(10) ? 'members' : 'public';
        return {
            id,
            created_at: (0, date_1.toDatabaseDate)(timestamp),
            updated_at: (0, date_1.toDatabaseDate)(timestamp),
            published_at: status === 'published'
                ? (0, date_1.toDatabaseDate)(timestamp)
                : status === 'scheduled'
                    ? (0, date_1.toDatabaseDate)(faker_1.faker.date.soon({ days: 5, refDate: timestamp }))
                    : null,
            uuid: faker_1.faker.string.uuid(),
            comment_id: this.type === 'post' ? id : null,
            title,
            type: this.type,
            slug: `${(0, string_1.slugify)(title)}-${faker_1.faker.string.numeric(3)}`,
            status,
            visibility,
            lexical: JSON.stringify({
                root: {
                    children: content.map((paragraph) => ({
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: 'normal',
                                style: '',
                                text: paragraph,
                                type: 'extended-text',
                                version: 1,
                            },
                        ],
                        direction: 'ltr',
                        format: '',
                        indent: 0,
                        type: 'paragraph',
                        version: 1,
                    })),
                    direction: 'ltr',
                    format: '',
                    indent: 0,
                    type: 'root',
                    version: 1,
                },
            }),
            html: content.map((paragraph) => `<p>${paragraph}</p>`).join(''),
            plaintext: content.join('\n\n'),
            email_recipient_filter: 'all',
            newsletter_id: this.type === 'post' && status === 'published' && (0, random_1.luck)(90)
                ? visibility === 'paid'
                    ? this.newsletters[0].id
                    : this.newsletters[1].id
                : null,
        };
    }
}
module.exports = PostsImporter;
