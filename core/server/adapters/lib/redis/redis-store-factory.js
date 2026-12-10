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
const defaultCacheManager = __importStar(require("cache-manager-ioredis"));
let redisStoreSingletonInstance;
/**
 * @param storeOptions options to pass to the Redis store instance
 * @param reuseConnection specifies if the Redis store/connection should be reused within the process
 * @param CacheManager CacheManager constructor to instantiate, defaults to cache-manager-ioredis
 */
const getRedisStore = (storeOptions, reuseConnection = true, CacheManager = defaultCacheManager) => {
    if (storeOptions && reuseConnection) {
        if (!redisStoreSingletonInstance) {
            redisStoreSingletonInstance = CacheManager.create(storeOptions);
        }
        return redisStoreSingletonInstance;
    }
    else {
        return CacheManager;
    }
};
// an object, not named exports, so tests can stub getRedisStore
exports.default = { getRedisStore };
