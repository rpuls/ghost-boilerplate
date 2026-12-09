"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Lazy, as before: each strategy loads only when first used
exports.default = {
    get admin() {
        return require('./admin');
    },
    get content() {
        return require('./content');
    },
};
