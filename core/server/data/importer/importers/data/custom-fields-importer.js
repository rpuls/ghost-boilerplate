"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomFieldsImporter = void 0;
const errors_1 = __importDefault(require("@tryghost/errors"));
const zod_1 = require("zod");
const identity_1 = require("@tryghost/metafield-types/identity");
const metafield_types_1 = require("@tryghost/metafield-types");
const schema_1 = __importDefault(require("../../../schema/schema"));
const filters_1 = require("../../../../lib/filters");
const metafields = __importStar(require("../../../../services/members-metafields"));
const schema_2 = require("../../../../services/members-metafields/metafields/schema");
// Imports a site's custom fields: the definitions of the fields its members hold values in. The
// values travel in the members CSV, which names each field by its key, as segments' filters and
// the checkout settings do, so every field is added under the key it had. Each is added through
// the custom fields service, so an imported field follows the rules, and the host's limits, that
// any new field does.
/**
 * A `members_metafields` row as an export holds it. Its settings are read for their shape alone,
 * as they are read from the table, and are checked against the rules when the field is added.
 */
const ExportedField = (0, schema_2.storedField)({
    namespace: zod_1.z.string(),
    key: zod_1.z.string(),
    name: zod_1.z.string(),
    status: schema_2.FieldStatusSchema,
    member_access: metafield_types_1.MemberAccessSchema,
    sort_order: zod_1.z.number(),
    created_at: zod_1.z.string(),
}).asStored;
const ExportData = zod_1.z.object({ members_metafields: zod_1.z.array(zod_1.z.unknown()).catch([]) });
/**
 * The name a field is imported under: `name` itself for the number 1, and otherwise `name` with
 * the number added, such as "Company (2)". Either is cut to fit the fields table, counting the
 * length as the custom fields service checks it, without splitting a character.
 */
function numbered(name, number, maxLength) {
    const suffix = number === 1 ? '' : ` (${number})`;
    let cut = '';
    for (const character of name.trim()) {
        if (cut.length + character.length > maxLength - suffix.length) {
            break;
        }
        cut += character;
    }
    return cut + suffix;
}
/**
 * The step of a data import that adds the file's custom fields. It has the shape the data
 * importer drives every step through.
 */
class CustomFieldsImporter {
    dataKeyToImport = 'members_metafields';
    options = { requiredImportedData: [], requiredExistingData: [] };
    requiredImportedData = {};
    requiredExistingData = {};
    problems = [];
    errors = [];
    importedData = [];
    importedDataToReturn = [];
    /** The rows of the file, which are read as fields once the import runs. */
    rows;
    constructor(allDataFromFile) {
        this.rows = ExportData.safeParse(allDataFromFile).data?.members_metafields ?? [];
    }
    async fetchExisting() { }
    async beforeImport() { }
    async replaceIdentifiers() { }
    /**
     * Adds each custom field in the file, in the order the file's site listed them, after the
     * site's own fields, in the import's transaction.
     *
     * A field the site already has a field under the key of is not added again, so a file can be
     * imported twice. A field whose name the site gives a field under another key is added with a
     * number, such as "Company (2)", because nobody can be asked for another name during an import
     * and the key is what everything else names it by. A field that can't be one, such as a list
     * with no options, or one the site can't hold, such as on a plan without custom fields, is left
     * out, and the problems say why.
     */
    async doImport({ transacting }) {
        const fields = this.readFields();
        if (fields.length === 0) {
            return;
        }
        const { definitions } = metafields.booted();
        const maxNameLength = schema_1.default.members_metafields.name.maxlength;
        const stored = await definitions.browse({ namespace: identity_1.CUSTOM_NAMESPACE, filter: filters_1.builder.in('status', Object.values(schema_2.FIELD_STATUS)) }, { kind: 'internal' }, transacting);
        const keys = new Set(stored.map(({ key }) => key));
        const context = { actor: null };
        /**
         * Whether a field has `name`, compared as the custom fields service compares names, and so
         * by the database's collation, which can count names as the same that differ by an accent.
         */
        const isNameTaken = async (name) => (await transacting('members_metafields')
            .where('namespace', identity_1.CUSTOM_NAMESPACE)
            .whereRaw('LOWER(name) = ?', [name.toLowerCase()])
            .first('id')) !== undefined;
        for (const field of fields) {
            if (keys.has(field.key)) {
                this.skipped(field, 'Custom field was not imported because the site already has it.');
                continue;
            }
            let number = 1;
            while (await isNameTaken(numbered(field.name, number, maxNameLength))) {
                number += 1;
            }
            let added;
            try {
                [added] = await definitions.add(context, identity_1.CUSTOM_NAMESPACE, [
                    {
                        name: numbered(field.name, number, maxNameLength),
                        key: field.key,
                        type: field.type,
                        settings: field.settings,
                        access: { member: field.member_access },
                    },
                ], transacting);
            }
            catch (err) {
                // A refused add has written nothing, so the import goes on without the field.
                if (!(err instanceof errors_1.default.ValidationError) &&
                    !(err instanceof errors_1.default.HostLimitError) &&
                    !(err instanceof errors_1.default.ConflictError)) {
                    throw err;
                }
                this.skipped(field, `Custom field was not imported: ${err.message}`);
                continue;
            }
            // Fields are added as active, so an archived one is archived once it's added.
            const imported = field.status === schema_2.FIELD_STATUS.archived
                ? (await definitions.edit(context, identity_1.CUSTOM_NAMESPACE, added.key, { status: schema_2.FIELD_STATUS.archived }, transacting)).next
                : added;
            keys.add(imported.key);
            this.importedData.push(imported);
            this.importedDataToReturn.push(imported);
        }
    }
    /**
     * The file's custom fields, in their site's order. Only custom fields are read: a field
     * another namespace holds belongs to whatever declared it, which adds its own fields. A row
     * that can't be read as a field is left out, and the problems say so.
     */
    readFields() {
        const fields = [];
        for (const row of this.rows) {
            const field = ExportedField.safeParse(row);
            if (!field.success) {
                this.problems.push({
                    message: 'Custom field was not imported because it could not be read.',
                    help: 'Custom field',
                    context: JSON.stringify(row),
                });
            }
            else if (field.data.namespace === identity_1.CUSTOM_NAMESPACE) {
                fields.push(field.data);
            }
        }
        return fields.sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
    }
    skipped(field, message) {
        this.problems.push({
            message,
            help: 'Custom field',
            context: JSON.stringify({ key: field.key, name: field.name }),
        });
    }
}
exports.CustomFieldsImporter = CustomFieldsImporter;
