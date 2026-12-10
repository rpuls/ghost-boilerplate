"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CheckoutService = exports.NOTHING_COLLECTED = void 0;
/** Every collected part asking for nothing. */
exports.NOTHING_COLLECTED = Object.freeze({
    shipping: null,
    phone: null,
});
/** How a checkout asks for each collected part: as set, without the tiers it covers. */
const ASKING = {
    shipping: ({ allowedCountries }) => ({ allowedCountries }),
    phone: () => ({}),
};
/**
 * The checkout the config makes for a subscription to this paid tier: its design, asking for
 * each collected part that covers the tier.
 */
function checkoutForTier(config, tierId) {
    const ask = (section, part) => part !== null && asksOn(part, tierId) ? ASKING[section](part) : null;
    return {
        design: config.design,
        asks: {
            shipping: ask('shipping', config.shipping),
            phone: ask('phone', config.phone),
        },
    };
}
/** Whether a checkout for this paid tier asks for what a collected part collects. */
function asksOn(part, tierId) {
    return part.tierIds === null || part.tierIds.includes(tierId);
}
/**
 * Decides the Stripe Checkout pages Ghost opens from the site's config: the checkout a buyer
 * gets, and previews of settings not saved yet. A checkout Ghost has no settings for is null,
 * so Stripe uses the merchant's own.
 */
class CheckoutService {
    deps;
    constructor(deps) {
        this.deps = deps;
    }
    /** The checkout for a subscription to this paid tier. */
    async readForTier(tierId) {
        const config = await this.readConfig();
        return config && checkoutForTier(config, tierId);
    }
    /** The checkout for a donation, a gift or a card update, which aren't for a tier: the design only. */
    async read() {
        const config = await this.readConfig();
        return config && { design: config.design, asks: exports.NOTHING_COLLECTED };
    }
    /**
     * The checkout a preview opens for this paid tier: in the given design, asking for the
     * collected parts it gives as checkouts would once they were saved, and for the rest as saved.
     * Refuses parts that saving would refuse.
     */
    async preview(tierId, { design, ...unsaved }) {
        const collection = await this.deps.config.readForCheckout(unsaved);
        return checkoutForTier({ ...collection, design }, tierId);
    }
    /**
     * The config as saved, or null when it can't be read. This never throws: a checkout without
     * Ghost's settings still takes payment, while a failed one doesn't.
     */
    async readConfig() {
        try {
            return await this.deps.config.readForCheckout();
        }
        catch (err) {
            this.deps.logging.error({ event: { name: 'stripe_checkout.config.read_failed' }, err }, 'Failed to read the Stripe Checkout config');
            return null;
        }
    }
}
exports.CheckoutService = CheckoutService;
