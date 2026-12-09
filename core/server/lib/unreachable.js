"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.unreachable = unreachable;
const errors_1 = __importDefault(require("@tryghost/errors"));
/**
 * Throws for a value its type rules out, such as in the `default` case of a switch that handles
 * every member of a union. The call only compiles while `value` is `never`, so adding a member to
 * the union makes every switch that doesn't handle it a type error.
 *
 * At runtime it can only be reached by a JavaScript caller or by data that doesn't match its type,
 * which is a bug in Ghost rather than a bad request, so it throws a server error.
 */
function unreachable(value, what) {
    throw new errors_1.default.InternalServerError({ message: `Unhandled ${what}: ${describe(value)}` });
}
function describe(value) {
    try {
        return JSON.stringify(value) ?? String(value);
    }
    catch {
        return String(value);
    }
}
