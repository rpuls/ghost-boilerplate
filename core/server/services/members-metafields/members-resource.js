"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DbMetafieldChangeEventWithMember = exports.DbChangeEventMember = exports.DbMemberChangeEvent = exports.METAFIELDS_RELATION = exports.MEMBERS_RESOURCE = void 0;
exports.changedForMembers = changedForMembers;
const zod_1 = require("zod");
const filter_1 = require("./metafields/filter");
const schema_1 = require("./metafields/schema");
/** Members, the one resource that holds metafields so far. */
exports.MEMBERS_RESOURCE = {
    name: 'members',
    tables: {
        fields: 'members_metafields',
        values: 'members_metafield_values',
        bindings: 'members_metafield_bindings',
    },
    idColumn: 'member_id',
    // Each field stores what its member may do with it, which a publisher sets per field.
    storedLevelFor: 'member',
};
/**
 * The Member filter relation that exposes metafield values, so a member filter can ask about
 * the member's values.
 */
exports.METAFIELDS_RELATION = (0, filter_1.metafieldsRelation)(exports.MEMBERS_RESOURCE);
/**
 * Whether an edit started or stopped members reading the definition: archiving or restoring it,
 * or keeping it from members or opening it to them. An edit is only made while the namespace is
 * available, so availability can't differ between the two.
 */
function changedForMembers(namespaces, { previous, next }) {
    return readByMembers(namespaces, previous) !== readByMembers(namespaces, next);
}
function readByMembers(namespaces, definition) {
    return (definition.status === schema_1.FIELD_STATUS.active &&
        namespaces.canRead({ kind: 'member' }, {
            namespace: definition.namespace,
            memberAccess: definition.access.member,
        }));
}
const { id, ...entryColumns } = schema_1.DbMetafieldChangeEvent.shape;
/**
 * An entry on a member's activity feed, as the table holds it. `member_id` comes second, as in
 * the table: the feed passes the parsed entry through, so the key order reaches the API.
 */
exports.DbMemberChangeEvent = zod_1.z.object({ id, member_id: zod_1.z.string(), ...entryColumns });
/** The member columns an entry is shown with: only what a feed row needs. */
exports.DbChangeEventMember = zod_1.z.object({
    id: zod_1.z.string(),
    uuid: zod_1.z.string(),
    name: zod_1.z.string().nullable(),
    email: zod_1.z.string(),
});
/**
 * An entry and its member read back together. Parses and nothing else: what to do with an
 * entry that doesn't parse is the reading service's decision.
 */
exports.DbMetafieldChangeEventWithMember = zod_1.z
    .object({ event: exports.DbMemberChangeEvent, member: exports.DbChangeEventMember })
    .transform(({ event, member }) => ({ ...event, member }));
