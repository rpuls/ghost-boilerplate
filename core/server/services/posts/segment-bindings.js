"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PostSegmentBindingsService = void 0;
const errors_1 = __importDefault(require("@tryghost/errors"));
const zod_1 = require("zod");
const db_errors_1 = require("../../lib/db-errors");
const ensure_transaction_1 = require("../../lib/ensure-transaction");
const TABLE = 'posts_segments';
const Slugs = zod_1.z.array(zod_1.z.string());
class PostSegmentBindingsService {
    knex;
    constructor({ knex }) {
        this.knex = knex;
    }
    async browse(postId, executor = this.knex) {
        return Slugs.parse(await executor(TABLE).where('post_id', postId).orderBy('segment_slug').pluck('segment_slug'));
    }
    edit(postId, slugs, executor = this.knex) {
        return (0, ensure_transaction_1.ensureTransaction)(executor, async (trx) => {
            const current = await this.browse(postId, trx);
            const released = current.filter((slug) => !slugs.includes(slug));
            const bound = slugs.filter((slug) => !current.includes(slug));
            await this.remove(trx, postId, released);
            await this.insert(trx, postId, bound);
            return { bound, released };
        });
    }
    destroy(postId, executor = this.knex) {
        return (0, ensure_transaction_1.ensureTransaction)(executor, async (trx) => {
            const released = await this.browse(postId, trx);
            await this.remove(trx, postId, released);
            return released;
        });
    }
    async remove(trx, postId, slugs) {
        if (slugs.length === 0) {
            return;
        }
        await trx(TABLE).where('post_id', postId).whereIn('segment_slug', slugs).del();
    }
    async insert(trx, postId, slugs) {
        if (slugs.length === 0) {
            return;
        }
        try {
            await trx(TABLE).insert(slugs.map((slug) => ({ post_id: postId, segment_slug: slug })));
        }
        catch (err) {
            if ((0, db_errors_1.isForeignKeyViolation)(err)) {
                throw new errors_1.default.ValidationError({
                    message: 'Segment not found.',
                    context: `A segment the recipients name does not exist: ${slugs.join(', ')}.`,
                    property: 'email_segment',
                });
            }
            throw err;
        }
    }
}
exports.PostSegmentBindingsService = PostSegmentBindingsService;
