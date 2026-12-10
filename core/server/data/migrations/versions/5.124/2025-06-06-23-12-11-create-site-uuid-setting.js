"use strict";
/**
 * This migration creates a new setting for the site UUID.
 * It will use the `site_uuid` configuration key if it is provided and is a valid UUID.
 * Otherwise, it will generate a new random UUID.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
const settings_utils_1 = require("../../../../services/settings/settings-utils");
exports.default = (0, utils_1.addSetting)({
    key: 'site_uuid',
    value: (0, settings_utils_1.getOrGenerateSiteUuid)(),
    type: 'string',
    group: 'core',
    flags: 'PUBLIC,RO',
});
