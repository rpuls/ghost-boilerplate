"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.fireAndForget = void 0;
const noop_1 = __importDefault(require("lodash/noop"));
/**
 * Run a function and completely ignore the results.
 */
const fireAndForget = (fn) => {
    try {
        void Promise.resolve(fn()).catch(noop_1.default);
    }
    catch {
        // Ignore synchronous failures too.
    }
};
exports.fireAndForget = fireAndForget;
