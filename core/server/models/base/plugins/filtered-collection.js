"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = filteredCollectionPlugin;
const bookshelf_plugins_1 = require("@tryghost/bookshelf-plugins");
const filters_1 = require("../../../lib/filters");
const resolved_filter_1 = require("./resolved-filter");
/**
 * A new model of `Model`'s kind with its custom query, the filter, its default and enforced
 * filters and the search applied to its query, then the model's own rewrite of that query.
 * @param Model - the model class the filter was resolved for
 * @param options - the resolved options
 * @param applyFilter - applies the resolved filter to the new model's query
 */
function filteredCollection(Model, options, applyFilter) {
    const collection = Model.forge();
    // Apply model-specific query behavior
    collection.applyCustomQuery(options);
    // Add Filter behavior
    applyFilter(collection);
    // Apply model-specific search behavior
    collection.applySearchQuery(options);
    // Authors are hidden unless they have posts. Apply that constraint before
    // fetchPage clones its count query so pagination cannot reveal hidden staff.
    // Keep this author-specific: tags have separate, established count semantics.
    if (collection.shouldHavePosts?.joinTable === 'posts_authors') {
        collection.query(bookshelf_plugins_1.hasPosts.addHasPostsWhere(collection.tableName, collection.shouldHavePosts));
        collection.shouldHavePosts = null;
    }
    Model.rewriteFilteredQuery(collection.query(), options);
    return collection;
}
/** The queries of `Model` with a filter that `applyFilter` applies. */
function filterQueries(Model, applyFilter) {
    return {
        collection: (options) => filteredCollection(Model, options, applyFilter),
        apply: applyFilter,
    };
}
function filteredCollectionPlugin(Bookshelf) {
    Bookshelf.Model = Bookshelf.Model.extend({}, {
        filterTransforms: [],
        /**
         * Rewrites, in place, the query a resolved filter built for this model, before the query
         * runs. It's called with the knex query builder and the resolved options, and a rewrite
         * must select the same rows. None by default.
         */
        rewriteFilteredQuery() { },
        async resolveFilter(options) {
            const filter = await filters_1.Filter.resolve(options.filter, (0, filters_1.listOf)(this.filterTransforms), options);
            return new resolved_filter_1.ResolvedFilter({ ...options }, filterQueries(this, (target) => {
                const tables = { relations: target.filterRelations?.() ?? {} };
                target.query((qb) => filter.querySQL(qb, tables));
            }));
        },
    });
}
