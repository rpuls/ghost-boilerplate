"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAdapterManager = getAdapterManager;
const index_1 = require("./index");
/**
 * Returns Ghost's adapter manager, and throws until boot has registered it.
 *
 * Transitional: only the files listed against this accessor in
 * `.dependency-cruiser-known-violations.json` may import it. Code that can take
 * arguments receives `adapterManager` from boot instead.
 */
function getAdapterManager() {
    return (0, index_1.read)('adapterManager');
}
