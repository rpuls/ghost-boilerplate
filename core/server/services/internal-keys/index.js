"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const service_1 = require("#support/service");
const collections_1 = require("#support/collections");
// Each internal integration is seeded with a single API key whose type is
// fixed by fixtures. Encoded here so callers don't have to know.
const SLUG_KEY_TYPE = {
    'ghost-scheduler': 'admin',
    'ghost-internal-frontend': 'content',
};
exports.default = (0, service_1.defineService)('Internal Keys', () => {
    // The Bookshelf registry has no TypeScript declarations. Keep its typed
    // boundary and acquisition here; constructing the map does not query keys.
    const models = require('../../models');
    return new collections_1.AutoFillingMap((slug) => models.Integration.getApiKeyBySlug(slug, SLUG_KEY_TYPE[slug]));
});
