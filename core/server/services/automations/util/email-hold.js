"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getEmailHoldRecheckAt = void 0;
const constants_1 = require("../constants");
/**
 * Holds automation emails only while the site awaits email verification. Plan limits on
 * members or emails do not hold them.
 */
const getEmailHoldRecheckAt = async (isEmailVerificationRequired) => (await isEmailVerificationRequired())
    ? new Date(Date.now() + constants_1.EMAIL_VERIFICATION_RECHECK_DELAY_MS)
    : null;
exports.getEmailHoldRecheckAt = getEmailHoldRecheckAt;
