"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Filter = void 0;
const errors_1 = __importDefault(require("@tryghost/errors"));
const condition_1 = require("./condition");
const sql_1 = require("./sql");
const EVERY_ROW = Object.freeze({});
function parsedFrom(filter) {
    if (filter === undefined || filter === null) {
        return EVERY_ROW;
    }
    if (!(filter instanceof condition_1.Condition)) {
        throw new errors_1.default.IncorrectUsageError({
            message: 'A filter must be a Condition: build it with the filter builder, or read filter text with parseCondition.',
        });
    }
    return structuredClone(filter.node);
}
class Filter {
    #parsed;
    constructor(parsed) {
        this.#parsed = parsed;
    }
    static async resolve(filter, transforms, context) {
        let parsed = parsedFrom(filter);
        for (const transform of transforms) {
            parsed = await transform(parsed, context);
        }
        return new Filter((0, sql_1.forSql)(parsed));
    }
    /** Adds the filter's conditions to `qb`'s WHERE clause; see `querySQL`. */
    querySQL(qb, tables) {
        (0, sql_1.querySQL)(qb, this.#parsed, tables);
    }
}
exports.Filter = Filter;
