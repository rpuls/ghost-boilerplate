"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadHostLimits = loadHostLimits;
const errors_1 = __importDefault(require("@tryghost/errors"));
const limit_service_1 = require("@tryghost/limit-service");
const DEFAULT_HELP_LINK = 'https://ghost.org/help/';
/**
 * Loads the host's limits into `limitService`. An incorrectly configured limit
 * is logged as a warning, so it does not stop Ghost booting. Loading stops at
 * that limit: the limits before it stay active, and it and the ones after it
 * are not loaded. Any other failure is thrown.
 */
function loadHostLimits(limitService, { config, db, logging }) {
    // Only an explicitly enabled billing URL replaces the default help link.
    const billingUrl = config.get('hostSettings:billing:url');
    const helpLink = config.get('hostSettings:billing:enabled') === true &&
        typeof billingUrl === 'string' &&
        billingUrl !== ''
        ? billingUrl
        : DEFAULT_HELP_LINK;
    let subscription;
    if (config.get('hostSettings:subscription')) {
        subscription = {
            startDate: startText(config.get('hostSettings:subscription:start')),
            interval: 'month',
        };
    }
    // The limit service parses the host's limits. Each still applies as the host
    // set it, including values outside the configuration the service accepts,
    // until PLA-703 refuses those. Each such value is logged on every start, with
    // one message, so production logs show which sites have one.
    const { limits, names, problems } = (0, limit_service_1.parseHostLimits)(config.get('hostSettings:limits'), {
        subscription,
    });
    for (const problem of problems) {
        logging.warn({ hostLimitConfig: problem }, limit_service_1.HOST_LIMIT_CONFIG_WARNING);
    }
    try {
        limitService.loadLimits({ limits, subscription, db, helpLink, errors: errors_1.default });
    }
    catch (error) {
        if (error instanceof errors_1.default.IncorrectUsageError) {
            logging.warn(error);
            // Loading stops at the limit that failed, so it and the ones after it
            // are not applied.
            const notLoaded = {
                code: 'limits-not-loaded',
                question: 7,
                limits: names.filter((name) => !limitService.isLimited(name)),
            };
            logging.warn({ hostLimitConfig: notLoaded }, limit_service_1.HOST_LIMIT_CONFIG_WARNING);
        }
        else {
            throw error;
        }
    }
}
/**
 * The subscription start as text, without changing what the limit service does
 * with it: it checks only that the start is truthy, then parses it as text. A
 * missing or falsy start stays falsy, so a periodic limit is still rejected
 * with an IncorrectUsageError, which is warned about above. A truthy start
 * whose text is empty, such as `[]`, or that has no text, such as
 * `{"toString": null}`, must stay truthy without stopping boot, so it becomes
 * another text that does not parse as a date either.
 */
function startText(start) {
    if (typeof start === 'string') {
        return start;
    }
    if (!start) {
        return '';
    }
    try {
        return String(start) || 'unparsable';
    }
    catch {
        return 'unparsable';
    }
}
