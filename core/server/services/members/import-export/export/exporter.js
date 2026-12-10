"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.toExportCsvRow = toExportCsvRow;
const moment_1 = __importDefault(require("moment"));
const node_stream_1 = require("node:stream");
const promises_1 = require("node:stream/promises");
const metafield_csv_1 = require("@tryghost/metafield-csv");
const logging = require('@tryghost/logging');
const errors = require('@tryghost/errors');
// The columns the export reads off the members table, checked against MemberDbRow so the
// query cannot select a column the row type does not declare.
const MEMBER_COLUMNS = ['id', 'email', 'name', 'note', 'status', 'created_at'];
function namesToCsv(items) {
    return items.map((item) => item.name).join(',');
}
// Encode a flattened export row into its CSV cells, type-checked against MemberExportRow:
// a change to that row must be handled here or this stops compiling. deleted_at is always
// null -- the export reads live members -- and complimentary_plan is written from comped.
function toExportCsvRow(row) {
    return {
        id: row.id,
        email: row.email,
        name: row.name,
        note: row.note,
        subscribed_to_emails: row.subscribed === true ? 'true' : 'false',
        complimentary_plan: row.comped === true ? 'true' : '',
        stripe_customer_id: row.stripe_customer_id,
        created_at: row.created_at,
        deleted_at: null,
        labels: namesToCsv(row.labels),
        tiers: namesToCsv(row.tiers),
        gift_id: row.gift_id || '',
        ...row.metafield_cells,
    };
}
const BATCH_SIZE = 1000;
// Streams the matching members as flat rows, each carrying its related data (tiers,
// labels, subscription, gift, Stripe customer, metafields) for the output serializer
// to turn into CSV lines. The members aggregate and metafields are reached only
// through the ports above, so nothing Bookshelf- or flag-shaped leaks into the export.
class MembersCSVExporter {
    _knex;
    _members;
    _metafields;
    _tracking;
    snapshotExportRunning = false;
    constructor({ knex, members, metafields, tracking }) {
        this._knex = knex;
        this._members = members;
        this._metafields = metafields;
        this._tracking = tracking;
    }
    async export(options = {}) {
        const filtered = Boolean(options.filter || options.search);
        const batched = filtered && (await this._members.canReadFilteredBatches(options));
        if (!batched) {
            return this.startExport(options, filtered, false);
        }
        if (this.snapshotExportRunning) {
            throw new errors.TooManyRequestsError({
                message: 'A filtered member export is already running. Try again after it finishes.',
            });
        }
        this.snapshotExportRunning = true;
        try {
            return await this.startExport(options, filtered, true);
        }
        catch (error) {
            this.snapshotExportRunning = false;
            throw error;
        }
    }
    async startExport(options, filtered, batched) {
        const start = Date.now();
        const reference = await this.fetchReferenceData();
        const ids = filtered && !batched ? await this._members.findFilteredIds(options) : null;
        logging.info({ event: { name: 'members-export.started' } }, 'Starting streaming export of members');
        const attempt = this._tracking.export(reference.activeMetafields);
        let rowsWritten = 0;
        let batchesWritten = 0;
        const snapshot = batched ? await this.openFilteredSnapshot(options) : null;
        let processingTransform;
        try {
            processingTransform = this.createProcessingTransform(reference, (rows) => {
                rowsWritten += rows;
                batchesWritten += 1;
                attempt.wrote(rows);
            }, snapshot?.transaction ?? this._knex);
        }
        catch (error) {
            await snapshot?.close();
            throw error;
        }
        // Over once the reader has taken every row, not once the last one is buffered for it, so a
        // small export that fits in the buffer still counts as broken off if its download is.
        const streamed = (snapshot
            ? (0, promises_1.pipeline)(node_stream_1.Readable.from(snapshot.batches), processingTransform).finally(async () => {
                try {
                    await snapshot.close();
                }
                finally {
                    this.snapshotExportRunning = false;
                }
            })
            : (0, promises_1.pipeline)(this._knex('members')
                .select(...MEMBER_COLUMNS)
                .modify((query) => {
                if (ids) {
                    query.whereIn('id', ids);
                }
            })
                .stream(), this.createBatchingTransform(), processingTransform)).then(() => (0, promises_1.finished)(processingTransform));
        streamed.then(() => logging.info({
            event: { name: 'members-export.completed' },
            durationMs: Date.now() - start,
            rows: rowsWritten,
            batches: batchesWritten,
        }, 'Members export completed'), 
        // The export's span logs a failure.
        () => { });
        attempt.ended(streamed);
        return processingTransform;
    }
    async openFilteredSnapshot(options) {
        // Keep the matching set stable across the download. Related reads use the
        // same connection so concurrent exports never wait for a second pool slot.
        const transaction = await this._knex.transaction({ isolationLevel: 'repeatable read' });
        const close = () => transaction.rollback();
        try {
            const read = await this._members.openFilteredBatchReader(options, transaction);
            const firstBatch = await read(MEMBER_COLUMNS, BATCH_SIZE);
            const batches = (async function* () {
                let batch = firstBatch;
                while (batch.length > 0) {
                    yield batch;
                    if (batch.length < BATCH_SIZE) {
                        return;
                    }
                    batch = await read(MEMBER_COLUMNS, BATCH_SIZE, batch[batch.length - 1].id);
                }
            })();
            return { transaction, batches, close };
        }
        catch (error) {
            await close();
            throw error;
        }
    }
    // products and labels are small, stable tables, read once up front as id->name
    // maps. Metafield definitions are read once too, which fixes the column set for
    // the whole file: archiving a field mid-export cannot leave the header ragged.
    // For exports outside a snapshot, subsequent batches may have empty cells
    // because each value read applies its own active filter.
    async fetchReferenceData() {
        const start = Date.now();
        const allProducts = await this._knex('products')
            .select('id', 'name')
            .then((rows) => rows.reduce((acc, product) => {
            acc[product.id] = product.name;
            return acc;
        }, {}));
        const allLabels = await this._knex('labels')
            .select('id', 'name')
            .then((rows) => rows.reduce((acc, label) => {
            acc[label.id] = label.name;
            return acc;
        }, {}));
        logging.info({ event: { name: 'members-export.reference_data_read' }, durationMs: Date.now() - start }, 'Read the products and labels an export names');
        const activeMetafields = await this._metafields.activeDefinitions();
        return { allProducts, allLabels, activeMetafields };
    }
    // Group the member stream into batches so the related-data reads are one query per
    // batch rather than one per member.
    createBatchingTransform() {
        let currentBatch = [];
        return new node_stream_1.Transform({
            objectMode: true,
            transform(member, encoding, callback) {
                currentBatch.push(member);
                if (currentBatch.length >= BATCH_SIZE) {
                    this.push(currentBatch);
                    currentBatch = [];
                }
                callback();
            },
            flush(callback) {
                if (currentBatch.length > 0) {
                    this.push(currentBatch);
                }
                callback();
            },
        });
    }
    // Each flattened row is pushed individually so a batch's rows do not pile up in memory.
    createProcessingTransform(reference, onWritten, executor) {
        const assembleRelatedData = (memberIds) => this.assembleRelatedData(memberIds, reference.activeMetafields, executor);
        const flattenBatch = (members, related) => this.flattenBatch(members, related, reference);
        return new node_stream_1.Transform({
            objectMode: true,
            writableHighWaterMark: 1,
            async transform(batch, encoding, callback) {
                try {
                    const memberIds = batch.map((member) => member.id);
                    const related = await assembleRelatedData(memberIds);
                    const rows = flattenBatch(batch, related);
                    rows.forEach((row) => this.push(row));
                    onWritten(rows.length);
                    callback();
                }
                catch (err) {
                    callback(err instanceof Error ? err : new errors.InternalServerError({ message: String(err) }));
                }
            },
        });
    }
    // One query per related table for the whole batch, not one per member. Metafield
    // values are read only when there are columns to fill.
    async assembleRelatedData(memberIds, activeMetafields, knex) {
        const [tiers, labels, stripeCustomers, subscriptions, gifts, metafieldValuesMap] = await Promise.all([
            knex('members_products')
                .select('member_id', knex.raw('GROUP_CONCAT(product_id) as tiers'))
                .whereIn('member_id', memberIds)
                .groupBy('member_id'),
            knex('members_labels')
                .select('member_id', knex.raw('GROUP_CONCAT(label_id) as labels'))
                .whereIn('member_id', memberIds)
                .groupBy('member_id'),
            knex('members_stripe_customers')
                .select('member_id', knex.raw('MIN(customer_id) as stripe_customer_id'))
                .whereIn('member_id', memberIds)
                .groupBy('member_id'),
            knex('members_newsletters').distinct('member_id').whereIn('member_id', memberIds),
            knex('gifts')
                .select('id', 'redeemer_member_id')
                .where('status', 'redeemed')
                .whereIn('redeemer_member_id', memberIds),
            activeMetafields.length > 0
                ? this._metafields.valuesForMembers(memberIds, knex)
                : new Map(),
        ]);
        return {
            tiersMap: new Map(tiers.map((row) => [row.member_id, row.tiers])),
            labelsMap: new Map(labels.map((row) => [row.member_id, row.labels])),
            stripeCustomerMap: new Map(stripeCustomers.map((row) => [
                row.member_id,
                row.stripe_customer_id,
            ])),
            subscribedSet: new Set(subscriptions.map((row) => row.member_id)),
            giftIdMap: new Map(gifts.map((row) => [
                row.redeemer_member_id,
                row.id,
            ])),
            metafieldValuesMap,
        };
    }
    flattenBatch(members, related, reference) {
        const { tiersMap, labelsMap, stripeCustomerMap, subscribedSet, giftIdMap, metafieldValuesMap } = related;
        const { allProducts, allLabels, activeMetafields } = reference;
        return members.map((row) => {
            const tierConcat = tiersMap.get(row.id);
            const tierIds = tierConcat ? tierConcat.split(',') : [];
            const labelConcat = labelsMap.get(row.id);
            const labelIds = labelConcat ? labelConcat.split(',') : [];
            return {
                ...row,
                subscribed: subscribedSet.has(row.id),
                comped: row.status === 'comped',
                gift_id: giftIdMap.get(row.id) || null,
                stripe_customer_id: stripeCustomerMap.get(row.id) || null,
                created_at: (0, moment_1.default)(row.created_at).toISOString(),
                tiers: tierIds.map((id) => ({ name: allProducts[id] })),
                labels: labelIds.map((id) => ({ name: allLabels[id] })),
                // Flattened here rather than in the serializer because the column set is
                // only knowable from the database. Every member carries a cell for every
                // active field's column, so a member with no values still contributes the
                // full set -- the CSV header is taken from whichever row streams first.
                metafield_cells: (0, metafield_csv_1.csvCellsForFields)(activeMetafields, metafieldValuesMap.get(row.id) || {}),
            };
        });
    }
}
exports.default = MembersCSVExporter;
