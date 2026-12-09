"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.startBetterAuth = startBetterAuth;
const security = __importStar(require("@tryghost/security"));
const logging_1 = require("./logging");
// The Better Auth module this thread starts, on globalThis under a Symbol.for
// key, as in shared.ts: a source and a compiled copy of this file each load
// their own copy of the module, and only the one recorded first is started, so
// the thread has one instance.
const moduleKey = Symbol.for('ghost/bootstrap/better-auth:module');
/** Gathers Better Auth's dependencies from Ghost's settings, config and database. */
function betterAuthDependencies() {
    const config = require('../core/shared/config');
    const settingsCache = require('../core/shared/settings-cache');
    const urlUtils = require('../core/shared/url-utils').default;
    const { knex } = require('../core/server/data/db');
    const spamPrevention = require('../core/server/web/shared/middleware/api/spam-prevention');
    const { GhostMailer } = require('../core/server/lib/mail');
    const { t } = require('../core/shared/i18n');
    const { blogIcon } = require('../core/server/lib/image');
    const labs = require('../core/shared/labs');
    const { createSignInCodeEmail } = require('../core/server/auth/emails/sign-in-code');
    return {
        db: knex,
        secret: settingsCache.get('admin_session_secret'),
        sessionMaxAgeMs: config.get('admin:sessionMaxAgeMs'),
        urlUtils,
        password: security.password,
        logger: (0, logging_1.provideLogger)(),
        limiters: {
            globalBlock: spamPrevention.globalBlock,
            globalReset: spamPrevention.globalReset,
            userLogin: spamPrevention.userLogin,
            userReset: spamPrevention.userReset,
            sendVerificationCode: spamPrevention.sendVerificationCode,
            userVerification: spamPrevention.userVerification,
            verificationEmail: spamPrevention.verificationEmail,
        },
        // The legacy reset email and token, until the reset flow moves (plan Phase 2)
        async sendPasswordResetEmail(email) {
            const passwordreset = require('../core/server/auth/passwordreset').default;
            const api = require('../core/server/api').endpoints;
            const token = await passwordreset.generateToken(email, api.settings);
            await passwordreset.sendResetNotification(token, api.mail);
        },
        // Only `true` turns it on, as in `auth/session`
        isStaffDeviceVerificationEnabled: () => config.get('security:staffDeviceVerification') === true,
        isEmailMfaRequired: () => settingsCache.get('require_email_mfa') === true,
        sendDeviceVerificationCode: createSignInCodeEmail({
            mailer: new GhostMailer(),
            t,
            getSiteTitle: () => settingsCache.get('title'),
            getSiteLogo: () => blogIcon.getIconUrl({ absolute: true, fallbackToDefault: false }) ||
                'https://static.ghost.org/v4.0.0/images/ghost-orb-1.png',
            getSiteUrl: () => urlUtils.urlFor('home', true),
        }),
        getRequestOrigin: (headers) => require('../core/server/auth/session').default.getOriginOfRequest({
            headers: Object.fromEntries(headers),
        }),
        apps: labs.isSet('apps'),
    };
}
/**
 * Starts Better Auth and returns its instance, which boot registers with Core's
 * bridge. `core/boot.js` calls it in initCore, after settings, which hold the
 * session secret, and only under `auth:engine: better-auth`; under legacy
 * nothing loads Better Auth.
 *
 * Every call in a thread returns the same instance, built and set up once:
 * Ghost boots more than once in one test process, and a later boot reuses it.
 * A failed setup fails boot.
 */
function startBetterAuth() {
    const module = (globalThis[moduleKey] ??=
        require('../core/server/auth/better-auth').betterAuth);
    return module.start(betterAuthDependencies());
}
