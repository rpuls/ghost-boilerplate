"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createNamespaces = createNamespaces;
const errors_1 = __importDefault(require("@tryghost/errors"));
const unreachable_1 = require("../../../lib/unreachable");
const metafield_types_1 = require("@tryghost/metafield-types");
/**
 * The namespaces fields can be defined in, each with its registration.
 *
 * A namespace is settled before any question about the caller. Asking the caller first gets
 * the order wrong in a way that shows: a request to define a field in a namespace nobody owns
 * would be refused for want of a permission, telling the caller to go and get one, when no
 * permission would have helped.
 */
function createNamespaces(registrations, { unowned, definitionLimit, storedLevelFor, }) {
    const byNamespace = new Map(registrations.map((registration) => [registration.namespace, registration]));
    const accessOf = (namespace) => byNamespace.get(namespace)?.access ?? unowned;
    // A definition's level for a caller, or else its namespace's, or else none. Every definition
    // stores a level for `storedLevelFor`, so that caller always gets the definition's.
    const grantFor = (access, caller, needs) => {
        if (caller.kind === storedLevelFor) {
            return { fields: 'by stored level', levels: needs };
        }
        return needs.includes(access[caller.kind] ?? metafield_types_1.MEMBER_ACCESS.none) ? ALL : NONE;
    };
    const owned = (namespace) => {
        const registration = byNamespace.get(namespace);
        if (!registration) {
            throw new errors_1.default.ValidationError({
                message: `Fields cannot be defined in the "${namespace}" namespace.`,
                property: 'namespace',
            });
        }
        return registration;
    };
    return {
        owned,
        readable(caller) {
            return {
                owned: registrations.map(({ namespace, access }) => ({
                    namespace,
                    grant: grantFor(access, caller, READS),
                })),
                unowned: grantFor(unowned, caller, READS),
            };
        },
        canRead(caller, field) {
            return reaches(grantFor(accessOf(field.namespace), caller, READS), field);
        },
        canWrite(caller, field) {
            return reaches(grantFor(accessOf(field.namespace), caller, WRITES), field);
        },
        unavailable() {
            return registrations
                .filter(({ limits }) => limits.some(makesUnavailable))
                .map(({ namespace }) => namespace);
        },
        async assertChangeable(namespace) {
            for (const limit of owned(namespace).limits) {
                switch (limit.kind) {
                    case 'availability':
                        if (!limit.isAvailable()) {
                            await limit.refuse();
                        }
                        break;
                    case 'count':
                        // Asked of adding only: no other change holds more fields.
                        break;
                    default:
                        (0, unreachable_1.unreachable)(limit, 'limit');
                }
            }
        },
        async assertRoom(namespace, held, adding) {
            // The namespace's own limits first, so a namespace switched off says so rather than that
            // it is full.
            for (const limit of [...owned(namespace).limits, definitionLimit]) {
                switch (limit.kind) {
                    case 'availability':
                        if (!limit.isAvailable()) {
                            await limit.refuse();
                        }
                        break;
                    case 'count':
                        await limit.assertRoom(held, adding);
                        break;
                    default:
                        (0, unreachable_1.unreachable)(limit, 'limit');
                }
            }
        },
    };
}
const ALL = { fields: 'all' };
const NONE = { fields: 'none' };
/** The levels that let a caller read values, and the one that lets it write them. */
const READS = [metafield_types_1.MEMBER_ACCESS.read, metafield_types_1.MEMBER_ACCESS.write];
const WRITES = [metafield_types_1.MEMBER_ACCESS.write];
function reaches(grant, field) {
    switch (grant.fields) {
        case 'all':
            return true;
        case 'none':
            return false;
        case 'by stored level':
            return grant.levels.includes(field.memberAccess);
        default:
            return (0, unreachable_1.unreachable)(grant, 'grant');
    }
}
function makesUnavailable(limit) {
    switch (limit.kind) {
        case 'availability':
            return !limit.isAvailable();
        case 'count':
            // A namespace with no room left still reads as it is stored.
            return false;
        default:
            return (0, unreachable_1.unreachable)(limit, 'limit');
    }
}
