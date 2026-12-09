"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MemberAccessSchema = exports.MEMBER_ACCESS = void 0;
exports.callerOfPrincipal = callerOfPrincipal;
exports.callerOf = callerOf;
const errors_1 = __importDefault(require("@tryghost/errors"));
const zod_1 = require("zod");
const metafield_types_1 = require("@tryghost/metafield-types");
Object.defineProperty(exports, "MEMBER_ACCESS", { enumerable: true, get: function () { return metafield_types_1.MEMBER_ACCESS; } });
Object.defineProperty(exports, "MemberAccessSchema", { enumerable: true, get: function () { return metafield_types_1.MemberAccessSchema; } });
const unreachable_1 = require("../../lib/unreachable");
const Id = zod_1.z.object({ id: zod_1.z.string() });
/** The parts of auth's principal metafields reads, one entry for each of auth's kinds. */
const PrincipalSchema = zod_1.z.discriminatedUnion('kind', [
    zod_1.z.object({ kind: zod_1.z.literal('user'), user: Id }),
    zod_1.z.object({ kind: zod_1.z.literal('integration'), integration: Id.nullable() }),
    zod_1.z.object({ kind: zod_1.z.literal('app'), app: Id, actingFor: Id.nullable() }),
    zod_1.z.object({ kind: zod_1.z.literal('internal') }),
    zod_1.z.object({ kind: zod_1.z.literal('anonymous') }),
]);
// Every principal auth can build reads as one of the above, so a kind auth adds fails to compile
// here until it is decided what it may do with metafields.
const readsEveryPrincipal = (principal) => principal;
void readsEveryPrincipal;
/** The caller a principal is. */
function callerOfPrincipal(principal) {
    switch (principal.kind) {
        case 'user':
            return { kind: 'staff', userId: principal.user.id };
        case 'integration':
            return { kind: 'integration', integrationId: principal.integration?.id ?? null };
        case 'app':
            return {
                kind: 'app',
                installationId: principal.app.id,
                actingFor: principal.actingFor?.id ?? null,
            };
        case 'internal':
            return { kind: 'internal' };
        case 'anonymous':
            return { kind: 'anonymous' };
        default:
            return (0, unreachable_1.unreachable)(principal, 'principal');
    }
}
/**
 * What an API request's context says about who made it: the principal auth resolved, Ghost's own
 * internal context, the member signed in on the Members API, which resolves no principal, and the
 * older fields auth fills from the principal, for a context Ghost's own code built without one.
 */
const RequestContext = zod_1.z
    .object({
    principal: PrincipalSchema.nullish().catch(null),
    internal: zod_1.z.unknown().optional(),
    member: Id.nullish().catch(null),
    user: zod_1.z.union([zod_1.z.string(), zod_1.z.number()]).nullish().catch(null),
    integration: Id.nullish().catch(null),
    api_key: zod_1.z.unknown().optional(),
})
    .catch({});
/**
 * The caller an API request is for, from the context the API framework hands its endpoint: its
 * principal when it names someone, else Ghost's internal context, else the signed-in member, else
 * the integration or staff user its older fields name. A context that names nobody is refused
 * rather than read as anyone, as no caller reaches these fields unnamed.
 */
function callerOf(context) {
    if (context === 'internal') {
        return { kind: 'internal' };
    }
    const read = RequestContext.parse(context ?? {});
    if (read.principal && read.principal.kind !== 'anonymous') {
        return callerOfPrincipal(read.principal);
    }
    if (read.internal) {
        return { kind: 'internal' };
    }
    if (read.member) {
        return { kind: 'member', memberId: read.member.id };
    }
    if (read.api_key) {
        return { kind: 'integration', integrationId: read.integration?.id ?? null };
    }
    if (read.user !== null && read.user !== undefined) {
        return { kind: 'staff', userId: String(read.user) };
    }
    throw new errors_1.default.NoPermissionError({
        message: 'Members metafields were asked for by a request that names nobody.',
    });
}
