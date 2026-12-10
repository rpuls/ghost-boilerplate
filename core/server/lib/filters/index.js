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
exports.refine = exports.only = exports.never = exports.narrow = exports.listOf = exports.enforce = exports.drop = exports.defaultUnless = exports.defaultTo = exports.aliasWith = exports.alias = exports.WITHHELD_FIELDS = exports.filterError = exports.statementsOf = exports.statementsIn = exports.parseFilter = exports.isParsedFilter = exports.Filter = exports.parseCondition = exports.isCondition = exports.builder = void 0;
exports.builder = __importStar(require("./builder"));
var condition_1 = require("./condition");
Object.defineProperty(exports, "isCondition", { enumerable: true, get: function () { return condition_1.isCondition; } });
Object.defineProperty(exports, "parseCondition", { enumerable: true, get: function () { return condition_1.parseCondition; } });
var filter_1 = require("./filter");
Object.defineProperty(exports, "Filter", { enumerable: true, get: function () { return filter_1.Filter; } });
var parse_1 = require("./parse");
Object.defineProperty(exports, "isParsedFilter", { enumerable: true, get: function () { return parse_1.isParsedFilter; } });
Object.defineProperty(exports, "parseFilter", { enumerable: true, get: function () { return parse_1.parseFilter; } });
var read_1 = require("./read");
Object.defineProperty(exports, "statementsIn", { enumerable: true, get: function () { return read_1.statementsIn; } });
Object.defineProperty(exports, "statementsOf", { enumerable: true, get: function () { return read_1.statementsOf; } });
var rejections_1 = require("./rejections");
Object.defineProperty(exports, "filterError", { enumerable: true, get: function () { return rejections_1.filterError; } });
var steps_1 = require("./steps");
Object.defineProperty(exports, "WITHHELD_FIELDS", { enumerable: true, get: function () { return steps_1.WITHHELD_FIELDS; } });
Object.defineProperty(exports, "alias", { enumerable: true, get: function () { return steps_1.alias; } });
Object.defineProperty(exports, "aliasWith", { enumerable: true, get: function () { return steps_1.aliasWith; } });
Object.defineProperty(exports, "defaultTo", { enumerable: true, get: function () { return steps_1.defaultTo; } });
Object.defineProperty(exports, "defaultUnless", { enumerable: true, get: function () { return steps_1.defaultUnless; } });
Object.defineProperty(exports, "drop", { enumerable: true, get: function () { return steps_1.drop; } });
Object.defineProperty(exports, "enforce", { enumerable: true, get: function () { return steps_1.enforce; } });
Object.defineProperty(exports, "listOf", { enumerable: true, get: function () { return steps_1.listOf; } });
Object.defineProperty(exports, "narrow", { enumerable: true, get: function () { return steps_1.narrow; } });
Object.defineProperty(exports, "never", { enumerable: true, get: function () { return steps_1.never; } });
Object.defineProperty(exports, "only", { enumerable: true, get: function () { return steps_1.only; } });
Object.defineProperty(exports, "refine", { enumerable: true, get: function () { return steps_1.refine; } });
