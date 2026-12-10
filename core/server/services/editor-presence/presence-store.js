"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RESOURCE_TYPES = void 0;
exports.isResourceType = isResourceType;
exports.encodeMember = encodeMember;
exports.decodeMember = decodeMember;
exports.documentOf = documentOf;
exports.RESOURCE_TYPES = ['post', 'page'];
function isResourceType(value) {
    return exports.RESOURCE_TYPES.includes(value);
}
function encodeMember(member) {
    const base = `${member.type}:${member.resourceId}:${member.userId}`;
    return member.tab ? `${base}:${member.tab}` : base;
}
function decodeMember(member) {
    const parts = member.split(':');
    if (parts.length !== 3 && parts.length !== 4) {
        return null;
    }
    const [type, resourceId, userId, tab] = parts;
    if (!isResourceType(type) || !resourceId || !userId || tab === '') {
        return null;
    }
    return tab === undefined ? { type, resourceId, userId } : { type, resourceId, userId, tab };
}
/** The document a member is on, as `type:resourceId`. */
function documentOf(member) {
    return member.split(':', 2).join(':');
}
