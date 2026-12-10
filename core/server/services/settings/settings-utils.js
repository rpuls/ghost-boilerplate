"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.obfuscatedSetting = void 0;
exports.getOrGenerateSiteUuid = getOrGenerateSiteUuid;
exports.hideValueIfSecret = hideValueIfSecret;
exports.isSecretSetting = isSecretSetting;
const node_crypto_1 = __importDefault(require("node:crypto"));
const logging_1 = __importDefault(require("@tryghost/logging"));
const validator_1 = __importDefault(require("@tryghost/validator"));
const config_1 = __importDefault(require("../../../shared/config"));
// The string returned when a setting is set as write-only
const obfuscatedSetting = '••••••••';
exports.obfuscatedSetting = obfuscatedSetting;
/**
 * @description // The function used to decide whether a setting is write-only
 */
function isSecretSetting(setting) {
    return /secret|api_key/.test(setting.key);
}
/**
 * @description The function that obfuscates a write-only setting
 */
function hideValueIfSecret(setting) {
    if (setting.value && isSecretSetting(setting)) {
        return { ...setting, value: obfuscatedSetting };
    }
    return setting;
}
// Cached site UUID to ensure consistency
let SITE_UUID;
/**
 * @description Get or generate a site UUID, used for seeding the site_uuid setting
 * Uses the configured site_uuid if valid, otherwise generates a new one
 * To get the `site_uuid` setting, use `settingsCache.get('site_uuid')` instead
 * @returns lowercase UUID
 */
function getOrGenerateSiteUuid() {
    if (!SITE_UUID) {
        try {
            const configuredSiteUuid = config_1.default.get('site_uuid');
            if (configuredSiteUuid && validator_1.default.isUUID(configuredSiteUuid)) {
                SITE_UUID = configuredSiteUuid.toLowerCase();
                logging_1.default.info(`Setting site_uuid to configured value: ${SITE_UUID}`);
            }
            else {
                SITE_UUID = node_crypto_1.default.randomUUID();
                logging_1.default.info(`Configured site_uuid was not found or invalid. Setting site_uuid to a new value: ${SITE_UUID}`);
            }
        }
        catch (error) {
            logging_1.default.error('Error getting site UUID from config. Setting site_uuid to a new value', error);
            SITE_UUID = node_crypto_1.default.randomUUID();
        }
    }
    return SITE_UUID.toLowerCase();
}
// Reset function for testing
getOrGenerateSiteUuid._reset = () => {
    SITE_UUID = undefined;
};
