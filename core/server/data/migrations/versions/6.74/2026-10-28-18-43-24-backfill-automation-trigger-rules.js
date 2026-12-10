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
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const errors = __importStar(require("@tryghost/errors"));
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    await knex('automation_trigger_rules').del();
    const automations = await knex('automations').select('id', 'trigger_tier_scope', 'created_at');
    const rules = [];
    // eslint-disable-next-line no-restricted-syntax -- Sites have at most 50 automations.
    for (const automation of automations) {
        const base = { automation_id: automation.id, created_at: automation.created_at };
        switch (automation.trigger_tier_scope) {
            case 'free':
                rules.push({
                    ...base,
                    id: (0, bson_objectid_1.default)().toHexString(),
                    trigger_type: 'free_signup',
                    scope: null,
                    product_id: null,
                });
                break;
            case 'all_paid':
                rules.push({
                    ...base,
                    id: (0, bson_objectid_1.default)().toHexString(),
                    trigger_type: 'paid_subscription_started',
                    scope: 'any_paid_tier',
                    product_id: null,
                });
                break;
            case 'selected_paid': {
                const tiers = await knex('automation_trigger_tiers')
                    .where('automation_id', automation.id)
                    .pluck('product_id');
                rules.push(...tiers.map((productId) => ({
                    ...base,
                    id: (0, bson_objectid_1.default)().toHexString(),
                    trigger_type: 'paid_subscription_started',
                    scope: 'specific_paid_tier',
                    product_id: productId,
                })));
                break;
            }
            case null:
                // This is a welcome email automation or invalid automation. Handle it by doing nothing.
                break;
            default:
                throw new errors.InternalServerError({
                    message: `Unexpected trigger_tier_scope for automation ${automation.id}: ${automation.trigger_tier_scope}`,
                });
        }
    }
    if (rules.length > 0) {
        await knex('automation_trigger_rules').insert(rules);
    }
    logging_1.default.info(`Backfilled ${rules.length} automation trigger rules`);
}, async function down() {
    logging_1.default.info('Keeping automation trigger rules until table rollback');
});
