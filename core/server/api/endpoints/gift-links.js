"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const actor_1 = require("../../lib/actor");
const gift_links_1 = __importDefault(require("../../services/gift-links"));
const permissionsService = require('../../auth/permissions');
async function assertCanEditAndGift(frame) {
    const { context, id } = frame.options;
    await permissionsService.canThis(context).manage.gift_link(id);
    await permissionsService.canThis(context).edit.post(id);
}
const noCacheInvalidation = { cacheInvalidate: false };
const controller = {
    docName: 'gift_links',
    browse: {
        headers: noCacheInvalidation,
        options: ['id'],
        validation: { options: { id: { required: true } } },
        permissions(frame) {
            return assertCanEditAndGift(frame);
        },
        query(frame) {
            return gift_links_1.default.service.getPost(frame.options.id);
        },
    },
    ensure: {
        headers: noCacheInvalidation,
        statusCode: 200,
        options: ['id'],
        validation: { options: { id: { required: true } } },
        permissions(frame) {
            return assertCanEditAndGift(frame);
        },
        query(frame) {
            return gift_links_1.default.service.ensure((0, actor_1.actingContext)(frame.options.context), frame.options.id);
        },
    },
    create: {
        headers: noCacheInvalidation,
        statusCode: 200,
        options: ['id'],
        validation: { options: { id: { required: true } } },
        permissions(frame) {
            return assertCanEditAndGift(frame);
        },
        query(frame) {
            return gift_links_1.default.service.create((0, actor_1.actingContext)(frame.options.context), frame.options.id);
        },
    },
    removeAll: {
        headers: noCacheInvalidation,
        statusCode: 200,
        permissions(frame) {
            return permissionsService.canThis(frame.options.context).remove_all.gift_link();
        },
        async query(frame) {
            const count = await gift_links_1.default.service.removeAll((0, actor_1.actingContext)(frame.options.context));
            return { count };
        },
    },
};
// module.exports (not export): the API framework loads controllers via require().
module.exports = controller;
