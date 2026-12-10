"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AttributionColumns = exports.Attribution = void 0;
const zod_1 = require("zod");
const schema_1 = __importDefault(require("../../data/schema/schema"));
const case_keys_1 = require("../case-keys");
const text_1 = require("./text");
// Members, subscriptions and donations record attribution in columns of the same lengths.
const columns = schema_1.default.members_created_events;
/**
 * Where a visitor came from, as the attribution columns hold it. A part Ghost doesn't know is
 * null, and each URL, referrer and UTM tag is cut to its column.
 */
exports.Attribution = zod_1.z.object({
    id: zod_1.z.string().nullable().default(null),
    url: (0, text_1.fitted)(columns.attribution_url.maxlength).nullable().default(null),
    type: zod_1.z.string().nullable().default(null),
    referrerSource: (0, text_1.fitted)(columns.referrer_source.maxlength).nullable().default(null),
    referrerMedium: (0, text_1.fitted)(columns.referrer_medium.maxlength).nullable().default(null),
    referrerUrl: (0, text_1.fitted)(columns.referrer_url.maxlength).nullable().default(null),
    utmSource: (0, text_1.fitted)(columns.utm_source.maxlength).nullable().default(null),
    utmMedium: (0, text_1.fitted)(columns.utm_medium.maxlength).nullable().default(null),
    utmCampaign: (0, text_1.fitted)(columns.utm_campaign.maxlength).nullable().default(null),
    utmTerm: (0, text_1.fitted)(columns.utm_term.maxlength).nullable().default(null),
    utmContent: (0, text_1.fitted)(columns.utm_content.maxlength).nullable().default(null),
});
exports.AttributionColumns = exports.Attribution.transform(({ id, url, type, ...rest }) => ({
    attribution_id: id,
    attribution_url: url,
    attribution_type: type,
    ...(0, case_keys_1.snakeKeys)(rest),
}));
