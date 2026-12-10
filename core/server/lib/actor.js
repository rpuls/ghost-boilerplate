"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readFrameIdentity = readFrameIdentity;
exports.actorFrom = actorFrom;
exports.appInstallationIdFrom = appInstallationIdFrom;
exports.actingContext = actingContext;
const zod_1 = require("zod");
// A part that is missing or malformed reads as absent, without affecting the others.
const FrameContext = zod_1.z.object({
    user: zod_1.z.string().min(1).nullish().catch(null),
    integration: zod_1.z
        .object({ id: zod_1.z.string().min(1) })
        .nullish()
        .catch(null),
    api_key: zod_1.z.unknown().optional(),
});
function readFrameIdentity(context) {
    const frame = FrameContext.safeParse(context ?? {});
    if (!frame.success) {
        return { userId: null, integrationId: null, viaApiKey: false };
    }
    return {
        userId: frame.data.user ?? null,
        integrationId: frame.data.integration?.id ?? null,
        viaApiKey: Boolean(frame.data.api_key),
    };
}
/**
 * Who made a request: the integration whose API key made it, or otherwise the staff user,
 * whether they signed in or used a staff token. Null when there is neither, as for a webhook
 * or a job. Bookshelf's `getActor` reads the same order.
 */
function actorFrom(identity) {
    if (identity.integrationId) {
        return { type: 'integration', id: identity.integrationId };
    }
    if (identity.userId) {
        return { type: 'user', id: identity.userId };
    }
    return null;
}
// Tied to the app principal's type, so renaming its fields fails to compile instead of quietly
// recording no app.
const AppPrincipalFrame = zod_1.z.object({
    principal: zod_1.z.object({
        kind: zod_1.z.literal('app'),
        app: zod_1.z.object({ id: zod_1.z.string().min(1) }),
    }),
});
/** Reads the app installation a request came through from its app principal, if it has one. */
function appInstallationIdFrom(context) {
    const frame = AppPrincipalFrame.safeParse(context);
    return frame.success ? frame.data.principal.app.id : undefined;
}
/** Reads the context a command needs from an API frame's context. */
function actingContext(context) {
    const appInstallationId = appInstallationIdFrom(context);
    return {
        actor: actorFrom(readFrameIdentity(context)),
        ...(appInstallationId ? { appInstallationId } : {}),
    };
}
