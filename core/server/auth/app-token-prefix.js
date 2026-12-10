"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.APP_TOKEN_PREFIX = void 0;
/**
 * The OAuth provider puts this at the start of every app token, so the Admin API can tell one
 * apart from other Bearer credentials before looking it up.
 */
exports.APP_TOKEN_PREFIX = 'ghost_app_';
