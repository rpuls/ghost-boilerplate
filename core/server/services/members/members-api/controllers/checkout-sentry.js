"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reportUnexpectedFailure = reportUnexpectedFailure;
const tracking_1 = require("../../../stripe/tracking");
function reportUnexpectedFailure(sentry, err) {
    if ((0, tracking_1.checkoutSessionRefusalOf)(err) === undefined) {
        sentry.captureException(err, {
            fingerprint: ['stripe_checkout', err.type, err.code ?? '', err.param ?? ''],
        });
    }
}
