"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createDropColumnMigration)('newsletters', 'border_color', {
    type: 'string',
    maxlength: 50,
    nullable: true,
});
