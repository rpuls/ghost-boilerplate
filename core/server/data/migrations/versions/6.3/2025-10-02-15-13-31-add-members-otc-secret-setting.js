"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
const crypto_1 = __importDefault(require("crypto"));
exports.default = (0, utils_1.addSetting)({
    key: 'members_otc_secret',
    value: crypto_1.default.randomBytes(64).toString('hex'),
    type: 'string',
    group: 'core',
});
