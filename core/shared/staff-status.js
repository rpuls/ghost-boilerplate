"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ACTIVE_STAFF_STATUSES = exports.WARN_STAFF_STATUSES = void 0;
exports.isActiveStaffStatus = isActiveStaffStatus;
/**
 * The statuses of a staff user who has failed some sign-ins and isn't locked yet. Signing in
 * sets them back to `active`.
 */
exports.WARN_STAFF_STATUSES = Object.freeze([
    'warn-1',
    'warn-2',
    'warn-3',
    'warn-4',
]);
/**
 * The statuses of a staff user who may sign in and act. The `User` model reads them as its
 * active states, and Better Auth's session gate and sign-in checks read them too.
 */
exports.ACTIVE_STAFF_STATUSES = Object.freeze([
    'active',
    ...exports.WARN_STAFF_STATUSES,
]);
function isActiveStaffStatus(status) {
    return typeof status === 'string' && exports.ACTIVE_STAFF_STATUSES.includes(status);
}
