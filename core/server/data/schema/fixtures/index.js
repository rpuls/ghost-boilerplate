"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.fixtureManager = exports.FixtureManager = void 0;
const fixture_manager_1 = require("./fixture-manager");
Object.defineProperty(exports, "FixtureManager", { enumerable: true, get: function () { return fixture_manager_1.FixtureManager; } });
const config_1 = __importDefault(require("../../../../shared/config"));
const fixturePath = config_1.default.get('paths').fixtures;
const fixtures = require(fixturePath);
exports.fixtureManager = new fixture_manager_1.FixtureManager(fixtures, {
    __OWNER_USER_ID__: (models) => models.User.generateId(),
});
