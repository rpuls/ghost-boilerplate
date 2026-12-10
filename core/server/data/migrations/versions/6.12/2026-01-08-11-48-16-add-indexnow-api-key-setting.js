"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = __importDefault(require("crypto"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addSetting)({
    key: 'indexnow_api_key',
    value: crypto_1.default.randomBytes(16).toString('hex'),
    type: 'string',
    group: 'indexnow',
});
