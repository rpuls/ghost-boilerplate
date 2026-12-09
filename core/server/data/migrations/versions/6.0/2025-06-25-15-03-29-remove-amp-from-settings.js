"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineTransactionalMigrations)((0, utils_1.removeSetting)('amp'), (0, utils_1.removeSetting)('amp_gtag_id'));
