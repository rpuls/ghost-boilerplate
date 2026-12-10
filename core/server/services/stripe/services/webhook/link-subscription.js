"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.linkOrConflict = linkOrConflict;
const errors_1 = __importDefault(require("@tryghost/errors"));
const db_errors_1 = require("../../../../lib/db-errors");
/**
 * Links a subscription to a member. Two deliveries of events for the same subscription, such as
 * its `created` and `updated` events or Stripe retrying an event Ghost is still handling, can both
 * try to insert it, so the one that finds it saved already fails with a conflict, which Stripe
 * retries.
 */
async function linkOrConflict(members, link) {
    try {
        await members.linkSubscription(link);
    }
    catch (err) {
        if (!(0, db_errors_1.isUniqueViolation)(err)) {
            throw err;
        }
        throw new errors_1.default.ConflictError({ err: err instanceof Error ? err : undefined });
    }
}
