"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = exports.config = void 0;
const fixtures_1 = require("../../schema/fixtures");
exports.config = {
    transaction: true,
};
const up = async function insertFixtures(options) {
    return await fixtures_1.fixtureManager.addAllFixtures(options);
};
exports.up = up;
