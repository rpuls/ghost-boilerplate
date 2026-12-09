"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CUSTOM_FIELDS_ACCESS = void 0;
exports.customFields = customFields;
const identity_1 = require("@tryghost/metafield-types/identity");
/**
 * Custom fields: the publisher's own namespace on members, with its owner, limits and access.
 * Staff with the custom fields permission manage them, and a host can switch them off. How many
 * a site can hold is Members' limit, the one every namespace on members has.
 */
function customFields({ limitService, }) {
    return {
        namespace: identity_1.CUSTOM_NAMESPACE,
        owner: { staff: 'member_custom_field' },
        limits: [hostSwitch(limitService, 'limitCustomFields')],
        access: exports.CUSTOM_FIELDS_ACCESS,
    };
}
/**
 * Staff, integrations and Ghost itself read and write every custom field. Members get nothing
 * from the namespace: each field stores what its member may do, which the publisher sets per
 * field. Apps and anonymous requests get nothing.
 */
exports.CUSTOM_FIELDS_ACCESS = {
    staff: 'write',
    integration: 'write',
    internal: 'write',
};
/**
 * A host limit that switches a feature off. The limit service is asked each time, as a host's
 * limits can change while Ghost runs, and its error carries the host's own words.
 */
function hostSwitch(limitService, name) {
    return {
        kind: 'availability',
        isAvailable: () => limitService.isDisabled(name) !== true,
        refuse: () => limitService.errorIfWouldGoOverLimit(name),
    };
}
