"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordStripeCheckoutConfigChanges = recordStripeCheckoutConfigChanges;
/**
 * Logs the changes the Stripe Checkout config service reports. This is the only place that knows
 * how a save reads in Admin's History; the service only says what happened.
 */
function recordStripeCheckoutConfigChanges(actionLog) {
    return async (trx, context, change) => {
        await actionLog.record(trx, context, actionFor(change));
    };
}
function actionFor(change) {
    switch (change.type) {
        case 'StripeCheckoutConfigSaved':
            return {
                resourceType: 'stripe_checkout_config',
                event: 'edited',
                resourceId: change.configId,
                // The config has no name of its own, so the action is named after what it configures.
                primaryName: 'Stripe Checkout',
            };
    }
}
