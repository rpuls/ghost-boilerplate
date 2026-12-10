"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = void 0;
/**
 * Filename must match the adapter name specified in config (adapters.cache.active: "Redis").
 * The adapter-manager loads adapters by constructing a path from the config value.
 *
 * @see core/shared/config/defaults.json
 * @see framework/foundation/src/adapter-manager/loader.ts
 */
var AdapterCacheRedis_1 = require("../lib/redis/AdapterCacheRedis");
Object.defineProperty(exports, "default", { enumerable: true, get: function () { return __importDefault(AdapterCacheRedis_1).default; } });
