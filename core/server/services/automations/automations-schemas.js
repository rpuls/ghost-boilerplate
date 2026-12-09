"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.editAutomationDataSchema = exports.addAutomationDataSchema = exports.editAutomationStatusOnlySchema = void 0;
const are_trigger_rules_valid_1 = require("./util/are-trigger-rules-valid");
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const zod_1 = require("zod");
const trigger_rules_1 = require("./trigger-rules");
const MAX_AUTOMATION_ACTIONS = 50;
const MAX_TRIGGER_RULES = 100;
const MAX_WAIT_HOURS = 720; // 30 days
const objectIdSchema = zod_1.z.string().refine((value) => bson_objectid_1.default.isValid(value));
const waitActionSchema = zod_1.z.object({
    id: objectIdSchema,
    type: zod_1.z.literal('wait'),
    data: zod_1.z.object({
        wait_hours: zod_1.z.number().int().positive().max(MAX_WAIT_HOURS),
    }),
});
const sendEmailActionSchema = zod_1.z.object({
    id: objectIdSchema,
    type: zod_1.z.literal('send_email'),
    data: zod_1.z.object({
        email_subject: zod_1.z.string(),
        email_lexical: zod_1.z.string(),
        email_design_setting_id: zod_1.z.string().min(1),
    }),
});
const edgeSchema = zod_1.z.object({
    source_action_id: objectIdSchema,
    target_action_id: objectIdSchema,
});
const automationShape = {
    name: zod_1.z.string().trim().min(1).max(191),
    description: zod_1.z.string().trim().max(2000),
    status: zod_1.z.enum(['active', 'inactive', 'archived']),
    actions: zod_1.z
        .array(zod_1.z.discriminatedUnion('type', [waitActionSchema, sendEmailActionSchema]))
        .max(MAX_AUTOMATION_ACTIONS),
    edges: zod_1.z.array(edgeSchema),
};
exports.editAutomationStatusOnlySchema = zod_1.z.strictObject({
    // We disallow status-only activations because they could allow activations to
    // happen with an invalid graph (e.g,. an email without a subject). If we
    // change this, we should validate the graph on status-only activations as
    // well.
    status: zod_1.z.enum(['inactive', 'archived']),
});
const triggerRulesSchema = zod_1.z
    .array(trigger_rules_1.automationTriggerRuleInputSchema)
    .min(1)
    .max(MAX_TRIGGER_RULES)
    .refine(are_trigger_rules_valid_1.areTriggerRulesValid, {
    error: 'Trigger rules must use one trigger type and scope, with unique product IDs for specific paid tiers and exactly one rule otherwise.',
});
exports.addAutomationDataSchema = zod_1.z.strictObject({
    ...automationShape,
    trigger_rules: triggerRulesSchema,
});
exports.editAutomationDataSchema = zod_1.z.object({
    ...automationShape,
    name: automationShape.name.optional(),
    description: automationShape.description.optional(),
    trigger_rules: triggerRulesSchema.optional(),
});
