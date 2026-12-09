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
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const commands = __importStar(require("../../../schema/commands"));
const TABLE = 'members_custom_field_values';
// The table keyed by the field's key, as it is now. `custom_field_key` is a foreign key
// to the definition's immutable, unique `key`.
const KEY_SHAPE = {
    id: { type: 'string', maxlength: 24, nullable: false, primary: true },
    custom_field_key: {
        type: 'string',
        maxlength: 191,
        nullable: false,
        references: 'members_custom_fields.key',
        cascadeDelete: true,
    },
    member_id: {
        type: 'string',
        maxlength: 24,
        nullable: false,
        references: 'members.id',
        cascadeDelete: true,
    },
    path: { type: 'string', maxlength: 191, nullable: false, defaultTo: '' },
    value_text: { type: 'text', maxlength: 65535, nullable: true },
    created_at: { type: 'dateTime', nullable: false },
    updated_at: { type: 'dateTime', nullable: true },
    '@@UNIQUE_CONSTRAINTS@@': [
        {
            columns: ['member_id', 'custom_field_key', 'path'],
            indexName: 'members_custom_field_values_leaf_unique',
        },
    ],
    '@@INDEXES@@': [['custom_field_key', 'path']],
};
// The prior shape, keyed by the field's id. Rebuilding it exactly is what makes the
// rollback reversible: the earlier leaf-rows migration's `down` alters `custom_field_id`
// (re-adding its indexes), so that column has to be back before this migration hands the
// rollback on. Identical to KEY_SHAPE apart from the foreign key column.
const ID_SHAPE = {
    id: { type: 'string', maxlength: 24, nullable: false, primary: true },
    custom_field_id: {
        type: 'string',
        maxlength: 24,
        nullable: false,
        references: 'members_custom_fields.id',
        cascadeDelete: true,
    },
    member_id: {
        type: 'string',
        maxlength: 24,
        nullable: false,
        references: 'members.id',
        cascadeDelete: true,
    },
    path: { type: 'string', maxlength: 191, nullable: false, defaultTo: '' },
    value_text: { type: 'text', maxlength: 65535, nullable: true },
    created_at: { type: 'dateTime', nullable: false },
    updated_at: { type: 'dateTime', nullable: true },
    '@@UNIQUE_CONSTRAINTS@@': [
        {
            columns: ['member_id', 'custom_field_id', 'path'],
            indexName: 'members_custom_field_values_leaf_unique',
        },
    ],
    '@@INDEXES@@': [['custom_field_id', 'path']],
};
// SQLite cannot alter a foreign key in place, so the column swap is a drop-and-recreate
// rather than an ALTER. Existing rows are discarded either way: the feature is behind the
// `membersCustomFields` flag with no released data, so a wipe is cheaper than a backfill.
// Re-running after a mid-migration crash is safe — the table is dropped first if present.
async function rebuild(knex, shape) {
    if (await knex.schema.hasTable(TABLE)) {
        await commands.deleteTable(TABLE, knex);
    }
    await commands.createTable(TABLE, knex, shape);
}
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Keying members_custom_field_values by custom_field_key');
    await rebuild(knex, KEY_SHAPE);
}, async function down(knex) {
    logging_1.default.info('Reverting members_custom_field_values to custom_field_id');
    await rebuild(knex, ID_SHAPE);
});
