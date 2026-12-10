"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddIndexMigration)('email_recipients', ['member_id', 'opened_at', 'email_id']);
