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
exports.sessionCookies = void 0;
exports.requireAdminOrigin = requireAdminOrigin;
exports.createSessionController = createSessionController;
const errors_1 = __importStar(require("@tryghost/errors"));
const error_1 = require("@better-auth/core/error");
const api_1 = require("better-auth/api");
const node_1 = require("better-auth/node");
const create_auth_1 = require("./create-auth");
const device_verification_1 = require("./plugins/device-verification");
const staff_lifecycle_1 = require("./plugins/staff-lifecycle");
// Legacy messages (`models/user.js`, `api/endpoints/session.js`), plus one generic sign-in error
const messages = {
    accessDenied: 'Access Denied.',
    accountSuspended: 'Your account was suspended.',
    incorrectCredentials: 'Your email or password is incorrect.',
    noOrigin: 'Could not determine origin of request. Please ensure an Origin or Referrer header is present.',
    codeSent: 'A 6-digit sign-in verification code has been sent to your email to keep your account safe.',
    noSessionUser: 'Could not fetch user from the session.',
    tooManyAttempts: 'Too many attempts.',
};
const NEEDS_2FA = [
    device_verification_1.DEVICE_VERIFICATION_ERROR_CODES.TOKEN_REQUIRED.code,
    device_verification_1.DEVICE_VERIFICATION_ERROR_CODES.NEW_DEVICE_DETECTED.code,
];
// Where better-call keeps the headers an endpoint set before an APIError
const API_ERROR_HEADERS = Symbol.for('better-call:api-error-headers');
// Ghost sets only the session and device-trust cookies; Better Auth also expires cookies Ghost never sets
const GHOST_COOKIES = [create_auth_1.SESSION_COOKIE_NAME, create_auth_1.DEVICE_COOKIE_NAME].flatMap((name) => [
    name,
    `__Secure-${name}`,
    `__Host-${name}`,
]);
const isSessionCookie = (cookie) => GHOST_COOKIES.includes(cookie.slice(0, cookie.indexOf('=')));
/** Better Auth's `Set-Cookie` headers, without the cookies Ghost never sets */
const sessionCookies = (headers) => headers.getSetCookie().filter(isSessionCookie);
exports.sessionCookies = sessionCookies;
function forwardSessionCookie(headers, res) {
    // An array, as express-session sends it
    res.setHeader('Set-Cookie', (0, exports.sessionCookies)(headers));
}
// Headers an endpoint set before it threw
function forwardErrorCookies(err, res) {
    const headers = err?.[API_ERROR_HEADERS];
    if (headers instanceof Headers) {
        forwardSessionCookie(headers, res);
    }
}
// Server-side calls skip Better Auth's origin checks, so this is the login-CSRF check
function assertAdminOrigin(deps, req) {
    const origin = deps.getOriginOfRequest(req);
    if (!origin) {
        throw new errors_1.default.BadRequestError({ message: messages.noOrigin });
    }
    const adminOrigin = deps.getAdminOrigin();
    if (origin !== adminOrigin) {
        throw new errors_1.default.BadRequestError({
            message: `Request made from incorrect origin. Expected '${adminOrigin}' received '${origin}'.`,
        });
    }
}
/** The login-CSRF check for a route whose controller creates a session it can't see the request of */
function requireAdminOrigin(deps) {
    return function requireAdminOriginMw(req, _res, next) {
        try {
            assertAdminOrigin(deps, req);
            next();
        }
        catch (err) {
            next(err);
        }
    };
}
/**
 * `/session` and `/session/verify` on Better Auth, with the legacy responses
 * and errors (plan §5.1, §5.3).
 */
function createSessionController(deps) {
    // One error for an unknown email or a wrong password, so sign-in does not enumerate staff
    // (status errors need a matching password). The lifecycle plugin has already emailed a locked user.
    const credentialsError = () => new errors_1.default.ValidationError({ message: messages.incorrectCredentials });
    function toGhostError(err) {
        if (!(0, api_1.isAPIError)(err)) {
            return errors_1.utils.isGhostError(err)
                ? err
                : new errors_1.default.UnauthorizedError({ message: messages.accessDenied, err: err });
        }
        const code = err.body?.code;
        if (code && NEEDS_2FA.includes(code)) {
            return new errors_1.default.NoPermissionError({
                code,
                context: messages.codeSent,
                errorType: 'Needs2FAError',
                message: err.message,
            });
        }
        switch (code) {
            case device_verification_1.DEVICE_VERIFICATION_ERROR_CODES.TOO_MANY_EMAILS.code:
                return new errors_1.default.TooManyRequestsError({
                    message: err.message,
                    context: messages.tooManyAttempts,
                });
            case device_verification_1.DEVICE_VERIFICATION_ERROR_CODES.EMAIL_FAILED.code:
                return new errors_1.default.EmailError({ message: err.message, err });
            case error_1.BASE_ERROR_CODES.INVALID_EMAIL_OR_PASSWORD.code:
            case error_1.BASE_ERROR_CODES.INVALID_EMAIL.code:
                return credentialsError();
            case staff_lifecycle_1.STAFF_LIFECYCLE_ERROR_CODES.PASSWORD_RESET_REQUIRED.code:
                return new errors_1.default.PasswordResetRequiredError();
            case staff_lifecycle_1.STAFF_LIFECYCLE_ERROR_CODES.ACCOUNT_SUSPENDED.code:
                return new errors_1.default.NoPermissionError({ message: messages.accountSuspended });
            default:
                if (err.statusCode === 429) {
                    return new errors_1.default.TooManyRequestsError({ message: err.message, err });
                }
                return new errors_1.default.UnauthorizedError({ message: messages.accessDenied, err: err });
        }
    }
    async function signIn(req, res, next, { email, password, token }) {
        try {
            assertAdminOrigin(deps, req);
            let headers;
            try {
                // `headers` without `request`, so Better Auth returns headers rather than a Response
                // The device verification plugin reads an inline `token` before validation strips it
                ({ headers } = await deps.getAuth().signInEmail({
                    body: { email, password, ...(token ? { token } : {}) },
                    headers: (0, node_1.fromNodeHeaders)(req.headers),
                    returnHeaders: true,
                }));
            }
            catch (err) {
                // An unverified session keeps its cookie, so the browser can verify it
                forwardErrorCookies(err, res);
                // A correct password that needs a code clears the count, as legacy sign-in does
                if ((0, api_1.isAPIError)(err) && NEEDS_2FA.includes(err.body?.code ?? '')) {
                    await deps.resetUserLogin(req);
                }
                throw toGhostError(err);
            }
            await deps.resetUserLogin(req);
            forwardSessionCookie(headers, res);
            res.sendStatus(201);
        }
        catch (err) {
            next(err);
        }
    }
    async function signOut(req, res, next) {
        try {
            const { headers } = await deps.getAuth().signOut({
                headers: (0, node_1.fromNodeHeaders)(req.headers),
                returnHeaders: true,
            });
            forwardSessionCookie(headers, res);
            res.sendStatus(204);
        }
        catch (err) {
            next(errors_1.utils.isGhostError(err)
                ? err
                : new errors_1.default.InternalServerError({ err: err }));
        }
    }
    async function sendVerification(req, res, next) {
        try {
            assertAdminOrigin(deps, req);
            await deps.getAuth().sendDeviceVerification({ headers: (0, node_1.fromNodeHeaders)(req.headers) });
            res.sendStatus(200);
        }
        catch (err) {
            // No session, or a verified one, which the gate does not let through
            if ((0, api_1.isAPIError)(err) && err.statusCode === 401) {
                return next(new errors_1.default.BadRequestError({ message: messages.noSessionUser }));
            }
            next(toGhostError(err));
        }
    }
    async function verify(req, res, next) {
        try {
            assertAdminOrigin(deps, req);
            const token = req.body?.token;
            if (typeof token !== 'string' || !token) {
                res.sendStatus(401);
                return;
            }
            const { headers } = await deps.getAuth().verifyDevice({
                body: { code: token },
                headers: (0, node_1.fromNodeHeaders)(req.headers),
                returnHeaders: true,
            });
            // The device-trust cookie
            forwardSessionCookie(headers, res);
            res.sendStatus(200);
        }
        catch (err) {
            // A wrong code, or no session to verify: legacy answers a bare 401
            if ((0, api_1.isAPIError)(err) && err.statusCode === 401) {
                res.sendStatus(401);
                return;
            }
            next(toGhostError(err));
        }
    }
    return { signIn, signOut, sendVerification, verify };
}
