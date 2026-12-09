"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.makeImporter = makeImporter;
exports.makeExporter = makeExporter;
const identity_1 = require("@tryghost/metafield-types/identity");
const importer_1 = __importDefault(require("./import/importer"));
const reader_1 = __importDefault(require("./import/reader"));
const row_1 = require("./import/row");
const spool_1 = require("./import/spool");
const tracing_1 = require("../../../lib/tracing");
const tracking_1 = require("./tracking");
const db_errors_1 = require("../../../lib/db-errors");
const exporter_1 = __importDefault(require("./export/exporter"));
/** An import is Ghost's own work, which reaches every field whoever started it. */
const INTERNAL = { kind: 'internal' };
const MembersCSVImporterStripeUtils = require('./import/stripe-utils');
const db = require('../../../data/db');
const models = require('../../../models');
const logging = require('@tryghost/logging');
const sentry = require('../../../../shared/sentry');
// The label with this name, compared as the database compares names. On MySQL that ignores case,
// as a member save does when it looks up the labels it names, so a label differing only in case is
// the one found.
async function findLabel(name) {
    const label = await models.Label.findOne({ name });
    return label ? row_1.importLabelSchema.parse(label.toJSON()) : null;
}
async function findOrCreateLabel(name, options) {
    const existing = await findLabel(name);
    if (existing) {
        return existing;
    }
    try {
        return row_1.importLabelSchema.parse((await models.Label.add({ name }, options)).toJSON());
    }
    catch (error) {
        // Another import that started in the same minute inserted the label after the lookup. Its
        // insert can break either unique column, the name or the slug made from it, so the label is
        // found by name rather than by which column refused this one.
        if (!(0, db_errors_1.isUniqueViolation)(error)) {
            throw error;
        }
        const created = await findLabel(name);
        if (!created) {
            throw error;
        }
        return created;
    }
}
// Build the members CSV importer. This is the composition root: today's models and
// services are wired behind the collaborators the importer declares, one per
// concern, so nothing Bookshelf-shaped leaks into the import service itself.
function makeImporter(deps) {
    // The members repository resolves asynchronously and is stable once ready, so
    // cache the promise and reuse it across every call the import makes.
    let membersRepositoryPromise;
    const getMembersRepository = () => (membersRepositoryPromise ??= deps.getMembersRepository());
    // The members aggregate, plus the import label folded in so the label
    // (member-tagging data) does not need a source of its own.
    const members = {
        get: async (query, options) => (await getMembersRepository()).get(query, options),
        create: async (values, options) => (await getMembersRepository()).create(values, options),
        update: async (values, options) => (await getMembersRepository()).update(values, options),
        getCustomerIdByEmail: async (email) => (await getMembersRepository()).getCustomerIdByEmail(email),
        linkStripeCustomer: async (link, options) => (await getMembersRepository()).linkStripeCustomer(link, options),
        findOrCreateLabel,
    };
    // The completion email: its recipient, links and delivery in one collaborator.
    const email = {
        send: deps.sendEmail,
        getDefaultRecipient: async () => (await models.User.getOwnerUser()).get('email'),
        links: {
            siteUrl: () => new URL(deps.urlFor('home', null, true)),
            membersUrl: (labelSlug) => {
                const url = new URL('members', deps.urlFor('admin', null, true));
                if (labelSlug) {
                    url.searchParams.set('label', labelSlug);
                }
                return url;
            },
        },
    };
    // Gifts is initialised at boot and always present at request time; the getter
    // resolves it lazily so the ready service is picked up whenever a row uses it.
    const gifts = {
        reassignRedeemer: (giftId, memberId, options) => deps.getGiftService().reassignRedeemer({
            giftId,
            memberId,
            transacting: options.transacting,
        }),
    };
    const metafields = {
        // Only the publisher's own fields: a file exported and imported again must not rewrite
        // the values another namespace's owner keeps.
        activeFields: async () => deps.metafields.definitions.browse({ namespace: identity_1.CUSTOM_NAMESPACE }, INTERNAL),
        planWrite: (values) => deps.metafields.values.planWrite(values, INTERNAL),
        applyWrite: (memberId, plan, executor) => deps.metafields.values.applyImportedWrite(memberId, plan, executor),
    };
    // The import job never rejects, so the jobs service never sees its failures, and the
    // inline path's bookkeeping failures never reach the request: a throw here would be
    // seen by nobody.
    const report = (error) => {
        try {
            logging.error({ event: { name: 'members.import.error' }, err: error }, '[Background Job] members-import error');
            sentry.captureException(error);
        }
        catch {
            // Callers report from catch and finally blocks, so this must not throw.
        }
    };
    return new importer_1.default({
        knex: deps.knex,
        readRows: reader_1.default,
        spool: (0, spool_1.createRowSpool)(require('../../adapter-manager').default.getAdapter('storage:imports')),
        members,
        tiers: {
            getDefault: deps.getDefaultTier,
            getByName: deps.getTierByName,
        },
        stripe: new MembersCSVImporterStripeUtils({
            stripeAPIService: deps.stripeAPIService,
            productRepository: deps.productRepository,
        }),
        gifts,
        metafields,
        email,
        report,
        dispatchJob: deps.dispatchJob,
        getTimezone: deps.getTimezone,
        getInlineThreshold: deps.getInlineThreshold,
        tracking: (0, tracking_1.importExportTracking)(tracing_1.tracer),
    });
}
// Build the members CSV exporter. The same composition root from the other direction:
// knex and the filtered member reads are wired here, and the metafields definitions and
// values services are injected (boot builds them before this one).
function makeExporter({ definitions, values, }) {
    const exporter = new exporter_1.default({
        knex: db.knex,
        members: {
            canReadFilteredBatches: (options) => models.Member.canOptimizeFreeSubscriberFilter(options),
            findFilteredIds: async (options) => {
                const page = await models.Member.findPage({
                    ...options,
                    withRelated: [],
                    columns: ['id'],
                    limit: 'all',
                });
                return page.data.map((member) => member.id);
            },
            openFilteredBatchReader: async (options, transacting) => {
                const activeNewsletterIds = await models.Member.activeNewsletterIds(transacting);
                const filterOptions = models.Member.filterOptions({ ...options, transacting, activeNewsletterIds }, 'findPage');
                const filter = await models.Member.resolveFilter(filterOptions);
                const query = filter.query();
                return (columns, limit, afterId) => {
                    const batch = query.clone();
                    if (afterId !== undefined) {
                        batch.where('members.id', '>', afterId);
                    }
                    return batch
                        .select(columns.map((column) => `members.${column}`))
                        .orderBy('members.id')
                        .limit(limit);
                };
            },
        },
        metafields: {
            // Boot builds the definitions and values services before this one, so they
            // are always present -- no not-initialised state to guard.
            // The same fields the import reads back.
            activeDefinitions: async () => definitions.browse({ namespace: identity_1.CUSTOM_NAMESPACE }, INTERNAL),
            valuesForMembers: (memberIds, executor) => values.getValuesForMany(memberIds, INTERNAL, executor),
        },
        tracking: (0, tracking_1.importExportTracking)(tracing_1.tracer),
    });
    return (options = {}) => exporter.export(options);
}
