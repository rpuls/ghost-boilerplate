"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StripeCheckoutConfigSaved = void 0;
const changes_1 = require("../../lib/changes");
/**
 * The site-wide Stripe Checkout config was saved. A save is an edit of the one config a site
 * has, from the config as it was to the config as it is now.
 */
class StripeCheckoutConfigSaved extends (0, changes_1.Edited)('StripeCheckoutConfigSaved') {
    /** The id of the row the config is stored in, which the config itself does not hold. */
    configId;
    constructor(previous, next, configId) {
        super(previous, next);
        this.configId = configId;
    }
}
exports.StripeCheckoutConfigSaved = StripeCheckoutConfigSaved;
