"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const service_1 = require("#support/service");
const editor_presence_service_1 = require("./editor-presence-service");
const memory_presence_store_1 = require("./memory-presence-store");
const redis_presence_store_1 = require("./redis-presence-store");
function isRedisBacked(cache) {
    return (typeof cache === 'object' &&
        cache !== null &&
        'redisClient' in cache &&
        typeof cache.rawKeyPrefix === 'string');
}
exports.default = (0, service_1.defineService)('Editor Presence', ({ adapterManager }) => {
    const logging = require('@tryghost/logging');
    const metrics = require('@tryghost/metrics');
    const labs = require('../../../shared/labs');
    const cache = adapterManager.getAdapter('cache:presence');
    // The adapter's `ttl` (seconds) sets how long a site's key may live.
    const retentionMs = (0, editor_presence_service_1.resolveRetentionMs)(cache.ttl);
    // An empty prefix would leave bare keys in a shared keyspace, so they get a namespace.
    const prefix = isRedisBacked(cache) && cache.rawKeyPrefix ? cache.rawKeyPrefix : 'presence:';
    const key = `${prefix}active`;
    const store = isRedisBacked(cache)
        ? new redis_presence_store_1.RedisPresenceStore({ client: cache.redisClient, key, leaseKey: `${prefix}leases` })
        : new memory_presence_store_1.MemoryPresenceStore();
    logging.info(`Editor presence using ${store.kind} store${store.kind === 'redis' ? ` at ${key}` : ''}, retention ${retentionMs / 1000}s`);
    return new editor_presence_service_1.EditorPresenceService({
        store,
        metrics,
        leaseFlag: () => labs.isSet('editorLeaseV2'),
        retentionMs,
    });
});
