"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = __importDefault(require("crypto"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.addSetting)({
    key: 'machine_payments_enabled',
    value: 'false',
    type: 'boolean',
    group: 'site',
}), (0, utils_1.addSetting)({
    key: 'machine_payments_currency',
    value: null,
    type: 'string',
    group: 'site',
}), (0, utils_1.addSetting)({
    key: 'machine_payments_amount',
    value: 100,
    type: 'number',
    group: 'site',
}), (0, utils_1.addSetting)({
    key: 'machine_payments_secret',
    value: crypto_1.default.randomBytes(64).toString('hex'),
    type: 'string',
    group: 'core',
}), (0, utils_1.addSetting)({
    key: 'machine_payments_deposit_address',
    value: null,
    type: 'string',
    group: 'core',
}), (0, utils_1.addSetting)({
    key: 'machine_payments_stripe_profile_id',
    value: null,
    type: 'string',
    group: 'site',
}));
