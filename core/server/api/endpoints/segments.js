"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const api_framework_1 = require("@tryghost/api-framework");
const actor_1 = require("../../lib/actor");
const segments_1 = __importDefault(require("../../services/segments"));
const serializers_1 = require("../../services/segments/serializers");
// Segments only appear in Admin, so changing one doesn't invalidate the site's cache.
const noCacheInvalidation = { cacheInvalidate: false };
const browse = (0, api_framework_1.defineMethod)({
    headers: noCacheInvalidation,
    schema: { options: serializers_1.SegmentBrowseOptions },
    permissions: true,
    query(frame) {
        return segments_1.default.service.browse({ include: frame.validated.options.include });
    },
});
const read = (0, api_framework_1.defineMethod)({
    headers: noCacheInvalidation,
    schema: { options: serializers_1.SegmentReadOptions },
    permissions: true,
    query(frame) {
        const { id, include } = frame.validated.options;
        return segments_1.default.service.read(id, { include });
    },
});
const add = (0, api_framework_1.defineMethod)({
    statusCode: 201,
    headers: noCacheInvalidation,
    schema: { body: (0, api_framework_1.resourceBody)('segments', serializers_1.NewSegmentBody) },
    permissions: true,
    query(frame) {
        return segments_1.default.service.add((0, actor_1.actingContext)(frame.options.context), frame.validated.body);
    },
});
const edit = (0, api_framework_1.defineMethod)({
    headers: noCacheInvalidation,
    schema: { options: serializers_1.SegmentRoute, body: (0, api_framework_1.resourceBody)('segments', serializers_1.SegmentEditBody) },
    permissions: true,
    query(frame) {
        return segments_1.default.service.edit((0, actor_1.actingContext)(frame.options.context), frame.validated.options.id, frame.validated.body);
    },
});
const reorder = (0, api_framework_1.defineMethod)({
    headers: noCacheInvalidation,
    schema: { body: serializers_1.SegmentOrderBody },
    permissions: { method: 'edit' },
    query(frame) {
        return segments_1.default.service.reorder(frame.validated.body);
    },
});
const destroy = (0, api_framework_1.defineMethod)({
    statusCode: 204,
    headers: noCacheInvalidation,
    schema: { options: serializers_1.SegmentRoute },
    permissions: true,
    query(frame) {
        return segments_1.default.service.destroy((0, actor_1.actingContext)(frame.options.context), frame.validated.options.id);
    },
});
const controller = {
    docName: 'segments',
    browse,
    read,
    add,
    edit,
    reorder,
    destroy,
};
// module.exports (not export): the API framework loads controllers via require().
module.exports = controller;
