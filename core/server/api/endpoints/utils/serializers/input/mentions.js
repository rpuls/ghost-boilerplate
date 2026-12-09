"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const filters_1 = require("../../../../../lib/filters");
const notBridgy = (0, filters_1.parseCondition)(`source:-~^'https://brid.gy/'`);
module.exports = {
    browse(_apiConfig, frame) {
        frame.options.filter = (0, filters_1.refine)(frame.options.filter, (0, filters_1.narrow)(notBridgy));
    },
};
