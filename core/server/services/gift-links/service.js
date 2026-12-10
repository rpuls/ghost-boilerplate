"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GiftLinksService = void 0;
const zod_1 = require("zod");
const errors_1 = __importDefault(require("@tryghost/errors"));
const codec_1 = require("./codec");
const models_1 = require("./models");
const changes_1 = require("./changes");
const ensure_transaction_1 = require("../../lib/ensure-transaction");
const linkedPostColumns = [
    ...codec_1.giftLinkColumns,
    'post_gift_links.post_id as post_id',
    'posts.title as post_title',
];
// A knex generic only asserts a column's type, so a title is checked as it is read. A link
// whose post's title could not be read fails the command, where an unchecked value would be
// reported and stored.
const PostTitle = zod_1.z.string();
const linkedPost = (row) => ({
    id: row.post_id,
    title: PostTitle.parse(row.post_title),
    giftLinks: [zod_1.z.decode(codec_1.giftLinkCodec, row)],
});
class GiftLinksService {
    knex;
    onGiftLinkUpdated;
    constructor({ knex, onGiftLinkUpdated, }) {
        this.knex = knex;
        this.onGiftLinkUpdated = onGiftLinkUpdated;
    }
    async getPost(postId, executor = this.knex) {
        return this.postFrom(postId, await this.postWithLiveLink(executor, postId));
    }
    // Anchored on posts: zero rows means the post itself doesn't exist, not merely that it has
    // no live link.
    postWithLiveLink(executor, postId) {
        return executor('posts')
            .where('posts.id', postId)
            .leftJoin('post_gift_links', 'post_gift_links.post_id', 'posts.id')
            .leftJoin('gift_links', 'gift_links.token', 'post_gift_links.gift_link_token')
            .select([...codec_1.giftLinkColumns, 'posts.title as post_title']);
    }
    postFrom(postId, rows) {
        if (rows.length === 0) {
            throw new errors_1.default.NotFoundError({ message: `Post ${postId} does not exist.` });
        }
        const giftLinks = rows
            .filter((row) => row.token !== null)
            .map((row) => zod_1.z.decode(codec_1.giftLinkCodec, row));
        return { id: postId, title: PostTitle.parse(rows[0].post_title), giftLinks };
    }
    async getPostByToken(token, executor = this.knex) {
        const row = await executor('post_gift_links')
            .join('gift_links', 'gift_links.token', 'post_gift_links.gift_link_token')
            .join('posts', 'posts.id', 'post_gift_links.post_id')
            .where('gift_links.token', token)
            .first(linkedPostColumns);
        return row ? linkedPost(row) : null;
    }
    /**
     * Returns the post with its live link, minting one if the post has none. Given a transaction as
     * `executor` it joins that transaction; given a plain connection it opens its own.
     */
    async ensure(context, postId, executor = this.knex) {
        return (0, ensure_transaction_1.ensureTransaction)(executor, async (trx) => {
            const existing = await this.lockedPost(trx, postId);
            if (existing.giftLinks.length) {
                return existing;
            }
            const post = await this.mint(trx, existing);
            await this.onGiftLinkUpdated(trx, context, new changes_1.GiftLinkAdded(existing, post));
            return post;
        });
    }
    /**
     * Replaces the post's live link with a new one. Given a transaction as `executor` it joins that
     * transaction; given a plain connection it opens its own.
     */
    async create(context, postId, executor = this.knex) {
        return (0, ensure_transaction_1.ensureTransaction)(executor, async (trx) => {
            const previous = await this.lockedPost(trx, postId);
            const post = await this.mint(trx, previous);
            await this.onGiftLinkUpdated(trx, context, 
            // A post with no live link to replace is given its first one.
            previous.giftLinks.length
                ? new changes_1.GiftLinkReset(previous, post)
                : new changes_1.GiftLinkAdded(previous, post));
            return post;
        });
    }
    /**
     * Removes every post's live link. The `gift_links` rows are kept as history; only the live
     * association is removed. Given a transaction as `executor` it joins that transaction; given a
     * plain connection it opens its own.
     */
    async removeAll(context, executor = this.knex) {
        return (0, ensure_transaction_1.ensureTransaction)(executor, async (trx) => {
            // The links are read with a lock, so the ones reported are the ones the delete removes.
            // Their posts are not locked: adding or resetting a link locks the post and then its link,
            // so locking a post here, after its link, could deadlock with either.
            const links = await trx('post_gift_links')
                .join('gift_links', 'gift_links.token', 'post_gift_links.gift_link_token')
                .forUpdate()
                .select([
                ...codec_1.giftLinkColumns,
                'post_gift_links.post_id as post_id',
            ]);
            const titles = new Map(zod_1.z
                .array(zod_1.z.object({ id: zod_1.z.string(), title: PostTitle }))
                .parse(await trx('posts')
                .whereIn('id', links.map((link) => link.post_id))
                .select('id', 'title'))
                .map((post) => [post.id, post.title]));
            const rows = links.map((link) => ({ ...link, post_title: titles.get(link.post_id) }));
            const removed = await trx('post_gift_links').del();
            if (rows.length > 0) {
                await this.onGiftLinkUpdated(trx, context, new changes_1.GiftLinksRemoved(rows
                    .map(linkedPost)
                    .map((previous) => new changes_1.GiftLinkRemoved(previous, { ...previous, giftLinks: [] }))));
            }
            return removed;
        });
    }
    /**
     * The post with its live link, with the post's row locked until `trx` ends, so two requests
     * changing one post's link take turns. A post that does not exist is refused as not found.
     *
     * The link is read with a lock too, after the post's. On MySQL a plain read sees the database
     * as it was at the transaction's first plain read, which in a caller's transaction can be
     * before the post was locked, so a plain read could miss a link that the request holding the
     * lock had just saved. A locking read sees what is committed now.
     */
    async lockedPost(trx, postId) {
        await trx('posts').where('id', postId).forUpdate().first('id');
        return this.postFrom(postId, await this.postWithLiveLink(trx, postId).forUpdate());
    }
    /** Gives the post a new live link, and returns the post as it is with that link. */
    async mint(trx, post) {
        const link = { token: (0, models_1.generateGiftLinkToken)(), createdAt: new Date() };
        await this.addToHistory(trx, post.id, link);
        await this.setLiveLink(trx, post.id, link);
        return { ...post, giftLinks: [link] };
    }
    addToHistory(trx, postId, link) {
        return trx('gift_links').insert({ ...zod_1.z.encode(codec_1.giftLinkCodec, link), post_id: postId });
    }
    setLiveLink(trx, postId, link) {
        return trx('post_gift_links')
            .insert({ post_id: postId, gift_link_token: link.token, created_at: link.createdAt })
            .onConflict('post_id')
            .merge({ gift_link_token: link.token, updated_at: link.createdAt });
    }
}
exports.GiftLinksService = GiftLinksService;
