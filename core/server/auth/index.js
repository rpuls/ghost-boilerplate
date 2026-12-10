"use strict";
// NOTE: this file must contain no export other than the `export =` below; see
// shared/config/index.ts. Each getter loads its module on first use.
module.exports = {
    // auth:engine, which is fixed for the process
    get isBetterAuth() {
        return require('../../shared/config').get('auth:engine') === 'better-auth';
    },
    get authorize() {
        return require('./authorize');
    },
    get authenticate() {
        return require('./authenticate').default;
    },
    get session() {
        return require('./session').default;
    },
    get setup() {
        return require('./setup');
    },
    get passwordreset() {
        return require('./passwordreset').default;
    },
    get resetAuthentication() {
        return require('./reset-authentication').default;
    },
    // Better Auth's session revocation; only under auth:engine better-auth
    get staffSessions() {
        return require('./better-auth/staff-sessions').default();
    },
    // App tokens from Better Auth's OAuth provider; under either engine, as it says whether apps
    // can get tokens
    get appTokens() {
        return require('./better-auth/app-tokens').default();
    },
    // Stripe Connect's OAuth state; only under auth:engine better-auth
    get stripeConnectState() {
        return require('./better-auth/stripe-connect-state').default();
    },
};
