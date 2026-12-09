"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const zod_1 = require("zod");
const service_1 = require("#support/service");
exports.default = (0, service_1.defineService)('Tags Public', ({ adapterManager }) => {
    const config = require('../../../shared/config');
    const events = require('../../lib/common/events');
    const cacheEnabled = zod_1.z.coerce
        .boolean()
        .parse(config.get('hostSettings:tagsPublicCache:enabled'));
    const cache = cacheEnabled
        ? adapterManager.getAdapter('cache:tagsPublic')
        : undefined;
    if (cache) {
        events.on('site.changed', () => {
            cache.reset();
        });
    }
    return { cache };
});
