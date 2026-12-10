"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
exports.default = {
    async up() {
        logging_1.default.warn('Skipping migration - noop');
    },
    async down() {
        logging_1.default.warn('Skipping migration - noop');
    },
};
