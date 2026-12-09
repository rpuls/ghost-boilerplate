"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SegmentsImporter = void 0;
exports.withoutSavedMemberViews = withoutSavedMemberViews;
const errors_1 = __importDefault(require("@tryghost/errors"));
const zod_1 = require("zod");
const segments_1 = __importDefault(require("../../../../services/segments"));
const errors_2 = require("../../../../services/segments/errors");
const models_1 = require("../../../../services/segments/models");
const saved_member_views_1 = require("../../../../services/segments/saved-member-views");
// Imports a site's segments, which Admin shows as saved member views.
//
// An export holds them in two places. An export from a version that stores segments in a table
// of their own has them as rows under `segments`, and again as entries of the `shared_views`
// setting, beside the posts list's saved views, for older versions to import. An older export
// has them in the setting alone. A segment is read once, from the rows when both places hold
// it, and added through the segments service, so an imported segment follows the rules any new
// segment does.
const ExportedSetting = zod_1.z.object({ key: zod_1.z.string(), value: zod_1.z.unknown() });
const ExportData = zod_1.z.object({
    segments: zod_1.z.array(zod_1.z.unknown()).catch([]),
    settings: zod_1.z.array(zod_1.z.unknown()).catch([]),
});
/**
 * A `shared_views` value without its saved member views, which are imported as segments. A
 * value that holds none, or that can't be read as views, is returned as it is.
 */
function withoutSavedMemberViews(value) {
    const entries = (0, saved_member_views_1.savedViewsIn)(value) ?? [];
    const kept = entries.filter((entry) => !saved_member_views_1.SavedMemberView.safeParse(entry).success);
    return kept.length === entries.length ? value : JSON.stringify(kept);
}
/**
 * The segments in an export file's data, in their order: its rows, then the saved member views
 * that aren't a row's copy in the setting.
 */
function exportedSegments(allDataFromFile) {
    const data = ExportData.safeParse(allDataFromFile);
    if (!data.success) {
        return [];
    }
    const rows = (0, saved_member_views_1.segmentsInRows)(data.data.segments);
    const inRows = new Set(rows.map(saved_member_views_1.segmentKey));
    const views = data.data.settings
        .flatMap((setting) => ExportedSetting.safeParse(setting).data ?? [])
        .filter(({ key }) => key === 'shared_views')
        .flatMap(({ value }) => (0, saved_member_views_1.savedViewsIn)(value) ?? [])
        .flatMap((entry) => saved_member_views_1.SavedMemberView.safeParse(entry).data ?? [])
        .filter((view) => !inRows.has((0, saved_member_views_1.segmentKey)(view)));
    return [...rows, ...views];
}
/**
 * The name a segment is imported under: `name` itself for the number 1, and otherwise `name` with
 * the number added, such as "VIP (2)". Either is cut to be no longer than a segment's name can be.
 */
function numbered(name, number) {
    const suffix = number === 1 ? '' : ` (${number})`;
    return [...name.trim()].slice(0, models_1.MAX_NAME_LENGTH - suffix.length).join('') + suffix;
}
const MAX_TRIES = 100;
function rejection(err) {
    if (!(err instanceof errors_1.default.ValidationError)) {
        throw err;
    }
    return `Segment was not imported: ${err.message}`;
}
/**
 * The step of a data import that adds the file's segments. It has the shape the data importer
 * drives every step through.
 */
class SegmentsImporter {
    dataKeyToImport = 'segments';
    options = { requiredImportedData: [], requiredExistingData: [] };
    requiredImportedData = {};
    requiredExistingData = {};
    problems = [];
    errors = [];
    importedData = [];
    importedDataToReturn = [];
    toImport;
    constructor(allDataFromFile) {
        this.toImport = exportedSegments(allDataFromFile);
    }
    async fetchExisting() { }
    async beforeImport() { }
    async replaceIdentifiers() { }
    /**
     * Adds each segment in the file, in the file's order and in the import's transaction.
     *
     * A segment that can't be one, such as one with an empty name or a filter that isn't valid NQL,
     * is left out and reported as a problem, and the import goes on. A segment whose name is taken
     * is added with a number, such as "VIP (2)", because nobody can be asked for another name
     * during an import. Every segment whose own name is free keeps it, so a segment only gets a
     * number when the site, or an earlier segment in the file, has its name.
     *
     * A segment keeps the slug it had on the site it was exported from when the segments service
     * accepts it, and gets one the service mints from its name when the site has that slug or a
     * filter can't name a segment by it, as a saved member view, which has no slug, does. A
     * segment added earlier in the import can be minted the slug a later segment of the file had,
     * and that later segment then gets a minted slug too.
     */
    async doImport({ transacting }) {
        if (this.toImport.length === 0) {
            return;
        }
        const ownNames = new Set(this.toImport.map(({ name }) => (0, models_1.normalizeName)(numbered(name, 1))));
        const existing = await segments_1.default.service.browse({}, transacting);
        const taken = {
            names: new Set(existing.map(({ name }) => (0, models_1.normalizeName)(name))),
            slugs: new Set(existing.map(({ slug }) => slug)),
        };
        for (const segment of this.toImport) {
            await this.add(segment, ownNames, taken, transacting);
        }
    }
    async add(segment, ownNames, taken, transacting) {
        const isFree = (number) => {
            const name = (0, models_1.normalizeName)(numbered(segment.name, number));
            return !taken.names.has(name) && (number === 1 || !ownNames.has(name));
        };
        const slug = segment.slug === undefined || taken.slugs.has(segment.slug.toLowerCase())
            ? undefined
            : segment.slug;
        let number = 1;
        for (let tried = 0; tried < MAX_TRIES; tried += 1) {
            while (!isFree(number)) {
                number += 1;
            }
            try {
                const added = await this.addUnder(numbered(segment.name, number), segment.filter, slug, transacting);
                taken.names.add((0, models_1.normalizeName)(added.name));
                taken.slugs.add(added.slug);
                this.importedData.push({ ...added, originalSlug: segment.slug });
                this.importedDataToReturn.push(added);
                return;
            }
            catch (err) {
                if (!(err instanceof errors_2.NameTakenError)) {
                    return this.skipped(segment, rejection(err));
                }
            }
            number += 1;
        }
        this.skipped(segment, 'Segment was not imported because no name was free for it.');
    }
    /**
     * Adds a segment under `name`, with `slug`. When the service rejects that slug, the segment is
     * added again without one, for the service to mint.
     */
    async addUnder(name, filter, slug, transacting) {
        if (slug !== undefined) {
            try {
                return await segments_1.default.service.add({ actor: null }, { name, filter, slug }, transacting);
            }
            catch (err) {
                if (!(err instanceof errors_1.default.ValidationError && err.property === 'slug')) {
                    throw err;
                }
            }
        }
        return segments_1.default.service.add({ actor: null }, { name, filter }, transacting);
    }
    skipped(segment, message) {
        this.problems.push({ message, help: 'Segment', context: JSON.stringify(segment) });
    }
}
exports.SegmentsImporter = SegmentsImporter;
