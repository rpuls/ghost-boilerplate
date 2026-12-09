"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.staffSessionOf = staffSessionOf;
exports.staffSessionRequired = staffSessionRequired;
const errors_1 = __importDefault(require("@tryghost/errors"));
const staff_status_1 = require("../../../shared/staff-status");
// Only they may open apps until other roles' access is decided
const APP_ROLES = new Set(['Administrator', 'Owner']);
/**
 * The verified Better Auth staff session of an active Administrator or Owner behind a
 * request. Anything else, such as a staff token or an integration's key, gets no app token.
 */
function staffSessionOf(principal) {
    if (principal?.kind === 'user' &&
        principal.method === 'session' &&
        principal.session?.verified === true &&
        (0, staff_status_1.isActiveStaffStatus)(principal.user.status) &&
        principal.user.roles.some(({ name }) => APP_ROLES.has(name))) {
        return { userId: principal.user.id, sessionId: principal.session.id };
    }
    throw staffSessionRequired();
}
/** The request isn't, or is no longer, a staff session that may open apps. */
function staffSessionRequired() {
    return new errors_1.default.NoPermissionError({
        message: 'Apps open only in a signed-in Administrator’s or Owner’s session.',
        code: 'APP_STAFF_SESSION_REQUIRED',
    });
}
