"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toAppTokensResponse = exports.toAppSessionsResponse = exports.toAppInstallationsResponse = exports.AppSessionTokenResource = void 0;
const zod_1 = require("zod");
const schema_1 = require("./schema");
const AppInstallationResource = zod_1.z.object({
    id: zod_1.z.string(),
    app_id: zod_1.z.string(),
    status: schema_1.AppInstallationStatus,
    revision: zod_1.z.number(),
    manifest_url: zod_1.z.string(),
    // It was checked when it was read, and parsing it again could rewrite its URLs.
    manifest: zod_1.z.custom(),
    icon_data_url: zod_1.z.string().nullable(),
    created_at: zod_1.z.date(),
    updated_at: zod_1.z.date().nullable(),
    history: zod_1.z.array(zod_1.z.custom()).optional(),
});
const AppInstallationsResponse = zod_1.z.object({
    app_installations: zod_1.z.array(AppInstallationResource),
});
/**
 * The app user token Admin sends for the app, as `Authorization: Bearer`. It acts for the staff
 * user within the installation's approved scopes, and is bound to their staff session.
 *
 * Admin's alone: it never reaches the app's frame. Session start and renewal return the same
 * shape.
 */
exports.AppSessionTokenResource = zod_1.z.object({
    access_token: zod_1.z.string(),
    /** Seconds from when Ghost answered, so the browser's clock doesn't matter */
    expires_in: zod_1.z.number().int().positive(),
});
const AppSessionsResponse = zod_1.z.object({
    app_sessions: zod_1.z.tuple([
        zod_1.z.object({
            installation: AppInstallationResource,
            token: exports.AppSessionTokenResource.nullable(),
            // Served as the preview endpoint serves it.
            preview: zod_1.z.custom().nullable(),
        }),
    ]),
});
const AppTokensResponse = zod_1.z.object({
    app_tokens: zod_1.z.tuple([exports.AppSessionTokenResource]),
});
exports.toAppInstallationsResponse = zod_1.z
    .array(zod_1.z.custom())
    .transform((installations) => ({
    app_installations: installations,
}))
    .pipe(AppInstallationsResponse);
exports.toAppSessionsResponse = zod_1.z
    .custom()
    .transform((session) => ({ app_sessions: [session] }))
    .pipe(AppSessionsResponse);
exports.toAppTokensResponse = zod_1.z
    .custom()
    .transform((token) => ({ app_tokens: [token] }))
    .pipe(AppTokensResponse);
