"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.filterError = filterError;
function filterError(Kind, rejection) {
    return new Kind(rejection);
}
