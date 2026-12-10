"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ResolvedFilter = void 0;
/** A model's query options with their filter resolved, and the methods that build its queries. */
class ResolvedFilter {
    /** A copy of the options the filter was resolved from. */
    #options;
    #queries;
    constructor(options, queries) {
        this.#options = options;
        this.#queries = queries;
    }
    /**
     * A new model of the kind the filter was resolved for, whose query has the filter applied, for
     * fetchPage and fetchAll. Its query doesn't join the options' transaction: fetchPage and
     * fetchAll take the transaction in their own options.
     */
    collection() {
        return this.#queries.collection(this.#options);
    }
    /**
     * The query of collection(), for a caller that adds its own select. It runs in the options'
     * transaction when they have one, and then locks the rows it selects when they ask for
     * `forUpdate`.
     */
    query() {
        const query = this.collection().query();
        const { transacting, forUpdate } = this.#options;
        if (transacting) {
            query.transacting(transacting);
            if (forUpdate) {
                query.forUpdate();
            }
        }
        return query;
    }
    /**
     * Applies the filter to `target`, a model of the kind the filter was resolved for that already
     * has the attributes it is fetched by, such as its id.
     */
    applyTo(target) {
        this.#queries.apply(target);
    }
}
exports.ResolvedFilter = ResolvedFilter;
