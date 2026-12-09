"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const service_1 = require("#support/service");
const MAGIC_LINK_TOKEN_VALIDITY = 24 * 60 * 60 * 1000;
const MAGIC_LINK_TOKEN_VALIDITY_AFTER_USAGE = 10 * 60 * 1000;
const MAGIC_LINK_TOKEN_MAX_USAGE_COUNT = 7;
exports.default = (0, service_1.defineService)('Newsletters', ({ limits, mail }) => {
    const NewslettersService = require('./newsletters-service');
    const SingleUseTokenProvider = require('../members/single-use-token-provider');
    const models = require('../../models');
    return new NewslettersService({
        NewsletterModel: models.Newsletter,
        MemberModel: models.Member,
        mail: require('../../lib/mail'),
        singleUseTokenProvider: new SingleUseTokenProvider({
            SingleUseTokenModel: models.SingleUseToken,
            validityPeriod: MAGIC_LINK_TOKEN_VALIDITY,
            validityPeriodAfterUsage: MAGIC_LINK_TOKEN_VALIDITY_AFTER_USAGE,
            maxUsageCount: MAGIC_LINK_TOKEN_MAX_USAGE_COUNT,
        }),
        urlUtils: require('../../../shared/url-utils').default,
        limitService: limits,
        labs: require('../../../shared/labs'),
        senderPolicy: mail.senderPolicy,
        logging: require('@tryghost/logging'),
        sentry: require('../../../shared/sentry'),
    });
});
