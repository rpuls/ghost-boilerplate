"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PostRevisions = void 0;
exports.removeAuthorFromRevisions = removeAuthorFromRevisions;
const filters_1 = require("./filters");
async function removeAuthorFromRevisions(model, authorId, options) {
    const revisions = await model.findAll({
        filter: filters_1.builder.on('post_revisions').eq('author_id', authorId),
        columns: ['id'],
        transacting: options.transacting,
    });
    const revisionIds = revisions.toJSON().map(({ id }) => id);
    if (revisionIds.length === 0) {
        return;
    }
    await model.bulkEdit(revisionIds, 'post_revisions', {
        data: {
            author_id: null,
        },
        column: 'id',
        transacting: options.transacting,
        throwErrors: true,
    });
}
class PostRevisions {
    config;
    model;
    constructor(deps) {
        this.config = deps.config;
        this.model = deps.model;
    }
    shouldGenerateRevision(current, revisions, options) {
        const latestRevision = revisions[revisions.length - 1];
        // If there's no revisions for this post, we should always save a revision
        if (revisions.length === 0) {
            return { value: true, reason: 'initial_revision' };
        }
        // check if the post has been unpublished
        const isUnpublished = options && options.newStatus === 'draft' && options.olderStatus === 'published';
        if (isUnpublished) {
            return { value: true, reason: 'unpublished' };
        }
        // check if the post has been published
        const isPublished = options && options.isPublished;
        if (isPublished) {
            return { value: true, reason: 'published' };
        }
        const forceRevision = options && options.forceRevision;
        const featuredImagedHasChanged = latestRevision.feature_image !== current.feature_image;
        const lexicalHasChanged = latestRevision.lexical !== current.lexical;
        const titleHasChanged = latestRevision.title !== current.title;
        const customExcerptHasChanged = latestRevision.custom_excerpt !== current.custom_excerpt;
        // CASE: we only want to save a revision if something has changed since the previous revision
        if (lexicalHasChanged ||
            titleHasChanged ||
            featuredImagedHasChanged ||
            customExcerptHasChanged) {
            // CASE: user has explicitly requested a revision by hitting cmd+s or leaving the editor
            if (forceRevision) {
                return { value: true, reason: 'explicit_save' };
            }
            // CASE: it's been X mins since the last revision, so we should save a new one
            if (Date.now() - latestRevision.created_at_ts > this.config.revision_interval_ms) {
                return { value: true, reason: 'background_save' };
            }
        }
        return { value: false };
    }
    async getRevisions(current, revisions, options) {
        const shouldGenerateRevision = this.shouldGenerateRevision(current, revisions, options);
        if (!shouldGenerateRevision.value) {
            return revisions;
        }
        const currentRevision = this.convertPostLikeToRevision(current);
        currentRevision.reason = shouldGenerateRevision.reason;
        if (revisions.length === 0) {
            return [currentRevision];
        }
        // Grab the most recent revisions, limited by max_revisions
        const updatedRevisions = [...revisions, currentRevision];
        if (updatedRevisions.length > this.config.max_revisions) {
            return updatedRevisions.slice(updatedRevisions.length - this.config.max_revisions, updatedRevisions.length);
        }
        else {
            return updatedRevisions;
        }
    }
    convertPostLikeToRevision(input, offset = 0) {
        return {
            post_id: input.id,
            lexical: input.lexical,
            created_at_ts: Date.now() - offset,
            author_id: input.author_id,
            feature_image: input.feature_image,
            feature_image_alt: input.feature_image_alt,
            feature_image_caption: input.feature_image_caption,
            title: input.title,
            custom_excerpt: input.custom_excerpt,
            reason: input.reason,
            post_status: input.post_status,
        };
    }
    async removeAuthorFromRevisions(authorId, options) {
        await removeAuthorFromRevisions(this.model, authorId, options);
    }
}
exports.PostRevisions = PostRevisions;
