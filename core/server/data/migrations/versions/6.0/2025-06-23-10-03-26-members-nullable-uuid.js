"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// Running drop nullable migration without foreign key checks disabled
// This is because uuid isn't used as a foreign key anywhere in the schema
exports.default = (0, utils_1.createDropNullableMigration)('members', 'uuid');
