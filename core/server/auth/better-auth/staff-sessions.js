"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createStaffSessions = createStaffSessions;
exports.default = getStaffSessions;
const session_controller_1 = require("./session-controller");
const better_auth_1 = require("../../../composition/better-auth");
/** Session changes on security events under `better-auth` (plan §5.4, Phase 2 steps 7–8). */
function createStaffSessions(deps) {
    return {
        /**
         * Also deletes legacy rows, so a rollback to `legacy` can't revive them (plan §8), and the
         * user's app tokens. Legacy rows are deleted even when revoking the rest fails.
         */
        async revokeUserSessions(userId) {
            const results = await Promise.allSettled([
                deps.getAuth().revokeUserSessions({ body: { userId } }),
                deps.deleteLegacyUserSessions(userId),
            ]);
            for (const result of results) {
                if (result.status === 'rejected') {
                    throw result.reason;
                }
            }
        },
        /** Also deletes every app token. */
        async revokeAllSessions() {
            await deps.getAuth().revokeAllSessions();
        },
        /**
         * A verified session for a user who just proved who they are; returns its
         * `Set-Cookie`. Callers have passed the admin-origin check, and a session
         * without an origin is anonymous.
         */
        async createVerifiedSession(userId, { ipAddress, userAgent } = {}) {
            const { headers } = await deps.getAuth().createVerifiedSession({
                body: { userId, origin: deps.getAdminOrigin(), ipAddress, userAgent },
                returnHeaders: true,
            });
            return (0, session_controller_1.sessionCookies)(headers);
        },
        /** As `createVerifiedSession`, for a user the SSO adapter resolved; unlocks a locked user */
        async createSsoSession(userId) {
            const { headers } = await deps.getAuth().createSsoSession({
                body: { userId, origin: deps.getAdminOrigin() },
                returnHeaders: true,
            });
            return (0, session_controller_1.sessionCookies)(headers);
        },
    };
}
let staffSessions;
/** Better Auth loads only under its engine, so callers check it first */
function getStaffSessions() {
    if (!staffSessions) {
        const { knex } = require('../../data/db');
        const urlUtils = require('../../../shared/url-utils').default;
        staffSessions = createStaffSessions({
            getAuth: () => (0, better_auth_1.getBetterAuth)().api,
            deleteLegacyUserSessions: (userId) => knex('sessions').where({ user_id: userId }).del(),
            getAdminOrigin: () => urlUtils.getAdminOrigin(),
        });
    }
    return staffSessions;
}
