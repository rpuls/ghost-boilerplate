"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppSessionTokens = void 0;
const errors_1 = __importDefault(require("@tryghost/errors"));
const staff_session_1 = require("./staff-session");
/** Why app tokens can't be issued on this site, whichever app it is. */
function tokensUnavailable(availability) {
    switch (availability) {
        case 'legacy_engine':
            return new errors_1.default.ConflictError({
                message: 'Apps need Ghost’s new auth engine, auth:engine better-auth.',
                code: 'APP_AUTH_ENGINE_UNSUPPORTED',
            });
        case 'needs_restart':
            return new errors_1.default.ConflictError({
                message: 'Apps can’t open until Ghost restarts with the apps flag on.',
                code: 'APP_TOKENS_UNAVAILABLE',
            });
    }
}
/**
 * Why no token could be issued for an installation that is still active. A staff session that
 * ended meanwhile is the request's problem; anything else is Ghost's.
 */
function notIssued(refused) {
    switch (refused) {
        case 'client_unavailable':
            return new errors_1.default.InternalServerError({
                message: 'The app’s OAuth client is missing or disabled, so no token was issued.',
            });
        case 'user_not_found':
            return new errors_1.default.InternalServerError({
                message: 'The staff user was not found, so no app token was issued.',
            });
        case 'session_unavailable':
            return (0, staff_session_1.staffSessionRequired)();
    }
}
/** The installation doesn't exist or has been uninstalled. */
function notInstalled() {
    return new errors_1.default.NotFoundError({
        message: 'This app is not installed.',
        code: 'APP_NOT_INSTALLED',
    });
}
/** The session can't go on: the installation was suspended, or changed since it started. */
function sessionEnded() {
    return new errors_1.default.ConflictError({
        message: 'This app session has ended.',
        code: 'APP_SESSION_ENDED',
    });
}
/**
 * The tokens an app session gets: who may have them, issuing and renewing them, and keeping
 * each installation's OAuth client in step with it. The installations service decides when a
 * session starts and what it shows; this decides what it's given to call Ghost with.
 */
class AppSessionTokens {
    appTokens;
    findInstallation;
    logging;
    constructor({ appTokens, findInstallation, logging, }) {
        this.appTokens = appTokens;
        this.findInstallation = findInstallation;
        this.logging = logging;
    }
    /**
     * The staff session an app session's tokens are bound to. Throws unless this site can issue
     * app tokens and the request is a verified staff session of a user who may open apps.
     */
    staffSessionFor(principal) {
        const availability = this.appTokens.availability();
        if (availability !== 'ready') {
            throw tokensUnavailable(availability);
        }
        return (0, staff_session_1.staffSessionOf)(principal);
    }
    /**
     * An app user token for an installation that was active when read, holding the scopes of its
     * approved manifest. Null when it was suspended meanwhile, or given `atRevision`, moved to
     * another revision; throws when it was uninstalled.
     *
     * Its client follows the installation, so a suspension or uninstall that lands while issuing
     * either refuses the token or deletes it before it's stored. The installation is read again
     * after issuing so neither is answered with a token, or with an error of Ghost's.
     *
     * A client refused for an installation that is still active is out of step with it, which a
     * reconcile written from a stale read can leave behind. It's brought in step from the fresh
     * read and issued once more.
     */
    issue(installation, staff, { atRevision } = {}) {
        return this.issueOnce(installation, staff, atRevision, { retry: true });
    }
    async issueOnce(installation, staff, atRevision, { retry }) {
        // The provider checks no scopes, so they come from the approved manifest
        const issued = await this.appTokens.issue({
            installationId: installation.id,
            userId: staff.userId,
            sessionId: staff.sessionId,
            scopes: installation.manifest.scopes,
        });
        if ('refused' in issued) {
            if (issued.refused === 'client_unavailable') {
                const current = await this.stillActive(installation);
                if (!current || (atRevision !== undefined && current.revision !== atRevision)) {
                    return null;
                }
                if (retry) {
                    await this.reconcileClient(current.id, current);
                    return this.issueOnce(installation, staff, atRevision, { retry: false });
                }
            }
            throw notIssued(issued.refused);
        }
        const current = await this.stillActive(installation);
        if (!current || (atRevision !== undefined && current.revision !== atRevision)) {
            return null;
        }
        return { access_token: issued.accessToken, expires_in: issued.expiresIn };
    }
    /**
     * The installation as it is now, or null when it's no longer active. Then its client is
     * brought in step again, which deletes any token issued meanwhile; when it's been
     * uninstalled, throws.
     */
    async stillActive(installation) {
        const current = await this.findInstallation(installation.id);
        if (current?.status === 'active') {
            return current;
        }
        await this.reconcileClient(installation.id, current);
        if (!current) {
            throw notInstalled();
        }
        return null;
    }
    /**
     * A fresh app user token for a session started at `revision`, without fetching the manifest.
     * Nothing about the session is stored. The same checks as starting a session, and the
     * session must still be current.
     */
    async renew(id, revision, principal) {
        const staff = this.staffSessionFor(principal);
        const installation = await this.findInstallation(id);
        if (!installation) {
            throw notInstalled();
        }
        if (installation.status !== 'active' || installation.revision !== revision) {
            throw sessionEnded();
        }
        const token = await this.issue(installation, staff, { atRevision: revision });
        if (!token) {
            throw sessionEnded();
        }
        return token;
    }
    /**
     * Brings the installation's OAuth client in step with it as it is now, once a change to it
     * has been made, outside that change's transaction. A failure is logged rather than failing
     * the change: every call with a token checks the installation, so a client out of step
     * grants nothing, and the next run heals it. A client of an installation that isn't active,
     * or has been uninstalled, is disabled and its tokens deleted.
     */
    async keepClientInStep(id) {
        let installation;
        try {
            // Not atomic with the client write: a run that stalls after this read can still land
            // after a newer one and delete a token issued since, which the app's renewal recovers.
            installation = await this.findInstallation(id);
        }
        catch (err) {
            this.logging.error(err);
            return;
        }
        await this.reconcileClient(id, installation);
    }
    /** Brings the client in step with an installation just read, undefined if uninstalled. */
    async reconcileClient(id, installation) {
        try {
            await this.appTokens.reconcileClient({
                id,
                active: installation?.status === 'active',
                scopes: installation?.manifest.scopes ?? [],
            });
        }
        catch (err) {
            this.logging.error(err);
        }
    }
}
exports.AppSessionTokens = AppSessionTokens;
