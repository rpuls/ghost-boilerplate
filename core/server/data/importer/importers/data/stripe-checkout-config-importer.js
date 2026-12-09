"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StripeCheckoutConfigImporter = void 0;
const errors_1 = __importDefault(require("@tryghost/errors"));
const zod_1 = require("zod");
const checkout_1 = require("@tryghost/checkout");
const identity_1 = require("@tryghost/metafield-types/identity");
const stripe_checkout_config_1 = __importDefault(require("../../../../services/stripe-checkout-config"));
// Imports a site's Stripe Checkout settings: the design checkout pages are shown in, and what
// checkout asks buyers for on which paid tiers, with the custom field each answer is saved into.
//
// An export holds them as the rows they are stored in: the design in the config's row, the tiers
// each collected part asks on as the tier requirement of the same name, and the field each of
// its answers is saved into as the binding of the port it's collected under. They are read back
// into what a save through the Admin API states, and saved through the checkout config service,
// so an imported part is checked as any save is: its tiers must be paid tiers the site has, and
// its fields custom fields of the right type, which the custom fields step has added by then.
const ExportData = zod_1.z.object({
    stripe_checkout_config: zod_1.z.array(zod_1.z.unknown()).catch([]),
    tier_requirements: zod_1.z.array(zod_1.z.unknown()).catch([]),
    tier_requirement_tiers: zod_1.z.array(zod_1.z.unknown()).catch([]),
    members_metafield_bindings: zod_1.z.array(zod_1.z.unknown()).catch([]),
    products: zod_1.z.array(zod_1.z.unknown()).catch([]),
});
const ConfigRow = zod_1.z.object({ design: zod_1.z.string().nullable() });
const RequirementRow = zod_1.z.object({
    requirement: zod_1.z.string(),
    tier_scope: zod_1.z.enum(['all_paid', 'selected_paid']),
    countries: zod_1.z.string().nullable(),
});
const RequirementTierRow = zod_1.z.object({ requirement: zod_1.z.string(), product_id: zod_1.z.string() });
const BindingRow = zod_1.z.object({
    port: zod_1.z.string(),
    metafield_namespace: zod_1.z.string(),
    metafield_key: zod_1.z.string(),
});
const ProductRow = zod_1.z.object({ id: zod_1.z.string(), name: zod_1.z.string(), slug: zod_1.z.string() });
const JsonText = zod_1.z.string().transform((text, ctx) => {
    try {
        return JSON.parse(text);
    }
    catch {
        ctx.addIssue({ code: 'custom', message: 'Not JSON.' });
        return zod_1.z.NEVER;
    }
});
const Countries = JsonText.pipe(zod_1.z.array(zod_1.z.string()));
/** The rows of `rows` that `schema` reads, as it reads them, leaving out the rest. */
function rowsOf(schema, rows) {
    return rows.flatMap((row) => schema.safeParse(row).data ?? []);
}
/**
 * Each collected part, as a save through the Admin API states it, from the part as the file's
 * site set it with its tiers found on this site. Null when the file doesn't say where each of its
 * answers is saved, which a site that collects the part always does.
 */
const PART_INPUTS = {
    shipping(part, tierIds) {
        const address = part.fieldOf(checkout_1.CHECKOUT_PORT.shippingAddress);
        const name = part.fieldOf(checkout_1.CHECKOUT_PORT.shippingName);
        if (!address || !name) {
            return null;
        }
        return {
            collect: true,
            ...(tierIds ? { tier_ids: tierIds } : {}),
            ...(part.countries ? { allowed_countries: part.countries } : {}),
            address: { custom_field_key: address },
            name: { custom_field_key: name },
        };
    },
    phone(part, tierIds) {
        const field = part.fieldOf(checkout_1.CHECKOUT_PORT.phone);
        if (!field) {
            return null;
        }
        return { collect: true, ...(tierIds ? { tier_ids: tierIds } : {}), custom_field_key: field };
    },
};
/**
 * The step of a data import that saves the file's Stripe Checkout settings. It has the shape the
 * data importer drives every step through, and runs after the tiers and custom fields steps, as
 * the settings name both.
 */
class StripeCheckoutConfigImporter {
    dataKeyToImport = 'stripe_checkout_config';
    options = { requiredImportedData: ['products'], requiredExistingData: [] };
    requiredImportedData = {};
    requiredExistingData = {};
    problems = [];
    errors = [];
    importedData = [];
    importedDataToReturn = [];
    data;
    constructor(allDataFromFile) {
        this.data = ExportData.safeParse(allDataFromFile).data ?? ExportData.parse({});
    }
    async fetchExisting() { }
    async beforeImport() { }
    async replaceIdentifiers() { }
    /**
     * Saves the design and each collected part the file's site had set, each on its own and in the
     * import's transaction, so a part that can't be saved leaves the others saved. What the file's
     * site had set replaces what this site has, as the settings import does with settings, and what
     * it hadn't set, such as a part it didn't collect, leaves this site's as it is.
     *
     * A part is saved for the tiers of the file that are on this site, whether the import added the
     * tier or the site had it already. A part none of whose tiers are, or that names a field this
     * site doesn't have, such as one the import had to leave out, is left out, and the problems say
     * why.
     */
    async doImport({ transacting }) {
        const inputs = [];
        const [config] = this.readableRows(ConfigRow, this.data.stripe_checkout_config);
        if (config?.design) {
            const design = JsonText.pipe(zod_1.z.record(zod_1.z.string(), zod_1.z.unknown())).safeParse(config.design);
            if (design.success) {
                inputs.push(['design', { customize: true, ...design.data }]);
            }
            else {
                this.unreadable(config);
            }
        }
        inputs.push(...(await this.collectedParts(transacting)));
        if (inputs.length === 0) {
            return;
        }
        const { config: service } = stripe_checkout_config_1.default.service;
        for (const [part, input] of inputs) {
            try {
                await service.edit({ actor: null }, { [part]: input }, transacting);
                this.importedData.push({ [part]: input });
                this.importedDataToReturn.push({ [part]: input });
            }
            catch (err) {
                // A refused save has saved none of the part, so the import goes on without it.
                if (!(err instanceof errors_1.default.ValidationError)) {
                    throw err;
                }
                this.skipped(part, input, `Checkout setting was not imported: ${err.message}`);
            }
        }
    }
    /** Each collected part the file's site set, as a save states it, with its tiers on this site. */
    async collectedParts(transacting) {
        const requirements = this.readableRows(RequirementRow, this.data.tier_requirements);
        if (requirements.length === 0) {
            return [];
        }
        const requirementTiers = this.readableRows(RequirementTierRow, this.data.tier_requirement_tiers);
        const bindings = this.readableRows(BindingRow, this.data.members_metafield_bindings).filter(({ metafield_namespace: namespace }) => namespace === identity_1.CUSTOM_NAMESPACE);
        const fieldOf = (port) => bindings.find((binding) => binding.port === port)?.metafield_key;
        const tierOnSite = await this.tiersOnSite(transacting);
        // A part from a newer version of Ghost, which this one can't ask for.
        for (const requirement of requirements) {
            if (!checkout_1.COLLECTED_PARTS.some((part) => part === requirement.requirement)) {
                this.skipped(requirement.requirement, requirement, 'Checkout setting was not imported because this version of Ghost does not collect it.');
            }
        }
        const parts = [];
        for (const name of checkout_1.COLLECTED_PARTS) {
            const requirement = requirements.find((row) => row.requirement === name);
            if (!requirement) {
                continue;
            }
            // Null for every paid tier, otherwise the ids the file gives its tiers. A part limited to
            // tiers none of which are left asks on none, which reads as off.
            const fileTierIds = requirement.tier_scope === 'all_paid'
                ? null
                : requirementTiers.filter((row) => row.requirement === name).map((row) => row.product_id);
            if (fileTierIds?.length === 0) {
                continue;
            }
            const countries = requirement.countries ? Countries.safeParse(requirement.countries) : null;
            if (countries && !countries.success) {
                // Asking anywhere instead would ask buyers the file's site never asked.
                this.skipped(name, requirement, 'Checkout setting was not imported because its countries could not be read.');
                continue;
            }
            const part = { countries: countries?.data ?? null, fieldOf };
            const tierIds = fileTierIds?.flatMap((id) => tierOnSite.get(id) ?? []) ?? null;
            const input = PART_INPUTS[name](part, tierIds);
            if (!input) {
                continue;
            }
            if (tierIds?.length === 0) {
                this.skipped(name, input, 'Checkout setting was not imported because none of its tiers were imported.');
                continue;
            }
            parts.push([name, input]);
        }
        return parts;
    }
    /**
     * The id each tier of the file has on this site, by the id it has in the file: the tier the
     * products step added for it, or otherwise the tier the site has under its name and slug, which
     * is how the products step finds a tier the site had already.
     */
    async tiersOnSite(transacting) {
        const onSite = new Map();
        for (const { id, originalId } of this.requiredImportedData.products ?? []) {
            onSite.set(originalId, id);
        }
        // A tier row that can't be read is the tiers step's to report.
        const fileTiers = rowsOf(ProductRow, this.data.products).filter(({ id }) => !onSite.has(id));
        if (fileTiers.length > 0) {
            const siteTiers = zod_1.z.array(ProductRow).parse(await transacting('products')
                .whereIn('slug', fileTiers.map(({ slug }) => slug))
                .select('id', 'name', 'slug'));
            for (const { id, name, slug } of fileTiers) {
                const tier = siteTiers.find((candidate) => candidate.slug === slug && candidate.name === name);
                if (tier) {
                    onSite.set(id, tier.id);
                }
            }
        }
        return onSite;
    }
    /**
     * The rows of `rows` that `schema` reads, as it reads them. A row it can't read, such as one
     * from a newer version of Ghost that stores a setting differently, is left out, and the problems
     * say so.
     */
    readableRows(schema, rows) {
        return rows.flatMap((row) => {
            const read = schema.safeParse(row);
            if (!read.success) {
                this.unreadable(row);
            }
            return read.data ?? [];
        });
    }
    unreadable(row) {
        this.problems.push({
            message: 'Checkout setting was not imported because it could not be read.',
            help: 'Checkout setting',
            context: JSON.stringify(row),
        });
    }
    skipped(part, input, message) {
        this.problems.push({
            message,
            help: 'Checkout setting',
            context: JSON.stringify({ [part]: input }),
        });
    }
}
exports.StripeCheckoutConfigImporter = StripeCheckoutConfigImporter;
