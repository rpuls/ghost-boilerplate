"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const service_1 = require("#support/service");
/**
 * Wires the Stats API over the application's database, URL and Tinybird
 * services and publishes it together with the optional host stats cache.
 */
exports.default = (0, service_1.defineService)('Stats', ({ adapterManager }) => {
    const StatsService = require('./stats-service');
    const { create: createTinybirdClient, initializeTinybirdForStats, } = require('./utils/tinybird');
    const db = require('../../data/db');
    const urlService = require('../url');
    const urlUtils = require('../../../shared/url-utils').default;
    const config = require('../../../shared/config');
    const settingsCache = require('../../../shared/settings-cache');
    const request = require('../../lib/request-external');
    const logging = require('@tryghost/logging');
    const TinybirdServiceWrapper = require('../tinybird');
    const { memberAvatarImage } = require('../members/member-avatar');
    const webAnalyticsEnabled = initializeTinybirdForStats({
        config,
        settingsCache,
        tinybirdWrapper: TinybirdServiceWrapper,
    });
    // The query client keeps this Tinybird instance; config and settings are
    // read again for every request it builds.
    const tinybirdClient = webAnalyticsEnabled
        ? createTinybirdClient({
            config,
            request,
            settingsCache,
            logging,
            tinybirdService: TinybirdServiceWrapper.instance,
        })
        : null;
    const api = StatsService.create({
        knex: db.knex,
        urlService,
        urlUtils,
        logging,
        tinybirdClient,
        memberAvatarImage,
    });
    const cache = config.get('hostSettings:statsCache:enabled')
        ? adapterManager.getAdapter('cache:stats')
        : null;
    return { api, cache };
});
