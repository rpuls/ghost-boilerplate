"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.betterAuth = void 0;
const module_1 = require("#support/module");
const create_auth_1 = require("./create-auth");
/**
 * Staff authentication under `auth:engine: better-auth`, as a shared module: bootstrap gathers its
 * dependencies and starts it, only under that engine and after settings, and boot registers the
 * instance with Core's bridge, where its readers reach it (`composition/better-auth.ts`).
 *
 * Building is synchronous. Its start awaits Better Auth's own deferred setup, so a bad setup
 * fails boot and not the first request.
 */
exports.betterAuth = (0, module_1.defineModule)('Better Auth', {
    create: create_auth_1.createAuth,
    start: async (auth) => {
        await auth.$context;
    },
});
