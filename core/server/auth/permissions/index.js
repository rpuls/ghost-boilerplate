"use strict";
// canThis(someUser).edit.posts([id]|[[ids]])
// canThis(someUser).edit.post(somePost|somePostId)
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
const can_this_1 = __importDefault(require("./can-this"));
const parse_context_1 = __importDefault(require("./parse-context"));
module.exports = {
    canThis: can_this_1.default,
    parseContext: parse_context_1.default,
};
