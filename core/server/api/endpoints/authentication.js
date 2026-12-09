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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const api_framework_1 = require("@tryghost/api-framework");
const errors = __importStar(require("@tryghost/errors"));
const logging_1 = __importDefault(require("@tryghost/logging"));
const tpl_1 = __importDefault(require("@tryghost/tpl"));
const auth_1 = __importDefault(require("../../auth"));
const adapter_manager_1 = __importDefault(require("../../services/adapter-manager"));
const invites_1 = __importDefault(require("../../services/invites"));
const users_1 = __importDefault(require("../../services/users"));
const api = require('./index');
const models = require('../../models');
const spamPrevention = require('../../web/shared/middleware/api/spam-prevention');
const schedulerAdapter = adapter_manager_1.default.getAdapter('scheduling');
// Chosen once at load, as in auth/authenticate.ts
const isBetterAuth = auth_1.default.isBetterAuth;
// The Express session the legacy engine attaches to the request
function requestSession(frame) {
    return frame.original.session;
}
async function destroyRequestSession(req) {
    if (!req || !req.session) {
        return;
    }
    const session = req.session;
    await new Promise((resolve, reject) => {
        session.destroy((err) => (err ? reject(err) : resolve()));
    });
}
const messages = {
    notTheBlogOwner: 'You are not the site owner.',
};
/**
 * Sends a password reset email. Does nothing for an unknown or suspended
 * email address
 */
async function sendPasswordResetEmail(email) {
    let token;
    try {
        token = await auth_1.default.passwordreset.generateToken(email, api.settings);
    }
    catch (err) {
        if (err instanceof errors.NotFoundError || err instanceof errors.NoPermissionError) {
            return;
        }
        throw err;
    }
    await auth_1.default.passwordreset.sendResetNotification(token, api.mail);
}
const controller = {
    docName: 'authentication',
    setup: (0, api_framework_1.defineMethod)({
        statusCode: 201,
        permissions: false,
        headers: {
            cacheInvalidate: true,
        },
        schema: {
            body: (0, api_framework_1.resourceBody)('setup', auth_1.default.setup.setupDetailsSchema),
        },
        async query(frame) {
            await auth_1.default.setup.assertSetupCompleted(false)();
            const setupDetails = { ...frame.validated.body, status: 'active' };
            let data = await auth_1.default.setup.setupUser(setupDetails);
            data = await auth_1.default.setup.doFixtures(data);
            data = await auth_1.default.setup.doProductAndNewsletter(data, api);
            data = await auth_1.default.setup.installTheme(data, api);
            const user = await auth_1.default.setup.doSettings(data, api.settings);
            auth_1.default.setup.sendWelcomeEmail(user.get('email'), api.mail).catch((err) => {
                logging_1.default.error(err);
            });
            return user;
        },
    }),
    updateSetup: (0, api_framework_1.defineMethod)({
        headers: {
            cacheInvalidate: true,
        },
        permissions: async (frame) => {
            const owner = await models.User.findOne({ role: 'Owner', status: 'all' });
            if (owner.id !== frame.options.context?.user) {
                throw new errors.NoPermissionError({ message: (0, tpl_1.default)(messages.notTheBlogOwner) });
            }
        },
        schema: {
            body: (0, api_framework_1.resourceBody)('setup', auth_1.default.setup.updateSetupDetailsSchema),
        },
        async query(frame) {
            await auth_1.default.setup.assertSetupCompleted(true)();
            const { name, email, password, blogTitle } = frame.validated.body;
            const setupDetails = { name, email, password, blogTitle, status: 'active' };
            const data = await auth_1.default.setup.setupUser(setupDetails);
            return auth_1.default.setup.doSettings(data, api.settings);
        },
    }),
    isSetup: {
        headers: {
            cacheInvalidate: false,
        },
        permissions: false,
        async query() {
            const isSetup = await auth_1.default.setup.checkIsSetup();
            if (isSetup) {
                return {
                    status: true,
                };
            }
            return {
                status: false,
            };
        },
    },
    generateResetToken: {
        headers: {
            cacheInvalidate: false,
        },
        validation: {
            docName: 'password_reset',
        },
        permissions: true,
        options: ['email'],
        async query(frame) {
            await auth_1.default.setup.assertSetupCompleted(true)();
            // Sent in the background, so the endpoint responds the same way, and as
            // quickly, whether or not a staff user has that email address
            sendPasswordResetEmail(frame.data.password_reset[0].email).catch((err) => {
                logging_1.default.error(err);
            });
        },
    },
    resetPassword: {
        headers: {
            cacheInvalidate: false,
        },
        validation: {
            docName: 'password_reset',
            data: {
                newPassword: { required: true },
                ne2Password: { required: true },
            },
        },
        permissions: false,
        options: ['ip', 'userAgent'],
        async query(frame) {
            await auth_1.default.setup.assertSetupCompleted(true)();
            const { options, tokenParts } = await auth_1.default.passwordreset.extractTokenParts(frame);
            const internalOptions = Object.assign(options, { context: { internal: true } });
            const doResetParams = await auth_1.default.passwordreset.doReset(internalOptions, tokenParts, api.settings);
            if (isBetterAuth) {
                // Signs the user out everywhere, then in here, verified (plan §5.1)
                const userId = doResetParams.user.id;
                await auth_1.default.staffSessions.revokeUserSessions(userId);
                frame.setHeader('Set-Cookie', await auth_1.default.staffSessions.createVerifiedSession(userId, {
                    ipAddress: frame.options.ip,
                    userAgent: frame.options.userAgent,
                }));
            }
            else {
                const session = requestSession(frame);
                if (!session) {
                    throw new errors.InternalServerError({
                        message: 'Could not initialize an admin session during password reset.',
                    });
                }
                // Rotate the session_id and mint a fresh verified session so that
                // any stolen or cloned copy of the pre-reset cookie is rejected
                // on its next request.
                await auth_1.default.session.sessionService.rotateAndAssignVerifiedUserToSession({
                    req: session.req,
                    user: doResetParams.user,
                    ip: frame.options.ip,
                });
            }
            // userLogin counts per IP, so clear this IP's failed sign-ins
            spamPrevention
                .userLogin()
                .reset({ ip: frame.options.ip })
                .catch((err) => logging_1.default.error(err));
            return {};
        },
    },
    acceptInvitation: {
        headers: {
            cacheInvalidate: false,
        },
        validation: {
            docName: 'invitations',
        },
        permissions: false,
        async query(frame) {
            await auth_1.default.setup.assertSetupCompleted(true)();
            return invites_1.default.service.accept(frame.data);
        },
    },
    isInvitation: {
        headers: {
            cacheInvalidate: false,
        },
        data: ['email'],
        validation: {
            docName: 'invitations',
        },
        permissions: false,
        async query(frame) {
            await auth_1.default.setup.assertSetupCompleted(true)();
            const email = frame.data.email;
            return models.Invite.findOne({ email, status: 'sent' }, frame.options);
        },
    },
    reset: {
        statusCode: 200,
        headers: {
            cacheInvalidate: false,
        },
        permissions: true,
        async query(frame) {
            const result = await auth_1.default.resetAuthentication({
                schedulerAdapter,
                userService: users_1.default.service,
                options: frame.options,
                // Under legacy too, so a later switch to better-auth can't revive them
                revokeAllSessions: isBetterAuth
                    ? () => auth_1.default.staffSessions.revokeAllSessions()
                    : () => models.Base.knex('user_sessions').del(),
            });
            // Express-session would otherwise re-save the current request's
            // session on the response, resurrecting the row deleteAllSessions
            // just wiped. Destroying the request session prevents the re-save
            // and emits a Set-Cookie that expires the cookie on the client.
            await destroyRequestSession(requestSession(frame)?.req);
            return result;
        },
    },
};
exports.default = controller;
