"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildSignedJob = buildSignedJob;
const errors_1 = __importDefault(require("@tryghost/errors"));
const url_utils_1 = __importDefault(require("../../../shared/url-utils"));
const utils_1 = require("./utils");
function buildSignedJob({ apiUrl, path, time, key, extra, getIdempotencyKey, }) {
    // Finite times can still fall outside the Date range.
    const publishedAt = new Date(time);
    if (Number.isNaN(publishedAt.valueOf())) {
        throw new errors_1.default.IncorrectUsageError({
            message: `Cannot build a scheduler job without a valid time (got ${time})`,
            context: path.join('/'),
        });
    }
    const signedAdminToken = (0, utils_1.getSignedAdminToken)({
        publishedAt: publishedAt.toISOString(),
        apiUrl,
        key,
    });
    const url = new URL(url_utils_1.default.urlJoin(apiUrl, ...path));
    url.searchParams.set('token', signedAdminToken);
    const jobExtra = { httpMethod: 'PUT', ...extra };
    if (getIdempotencyKey) {
        jobExtra.idempotencyKey = getIdempotencyKey(url);
    }
    return { time, url: url.toString(), extra: jobExtra };
}
