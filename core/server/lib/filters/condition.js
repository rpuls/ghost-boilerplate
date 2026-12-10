"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Condition = void 0;
exports.parseCondition = parseCondition;
exports.isCondition = isCondition;
const parse_1 = require("./parse");
class Condition {
    parsed;
    constructor(parsed) {
        this.parsed = parsed;
    }
    get node() {
        return this.parsed;
    }
}
exports.Condition = Condition;
function parseCondition(text) {
    return new Condition((0, parse_1.parseFilter)(text));
}
function isCondition(value) {
    return value instanceof Condition;
}
