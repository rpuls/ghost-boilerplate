"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.prepareFilter = prepareFilter;
const filters_1 = require("../../../lib/filters");
function conditionOf([first, ...rest]) {
    return filters_1.builder.or((0, filters_1.parseCondition)(first), ...rest.map((text) => (0, filters_1.parseCondition)(text)));
}
function prepareFilter(transforms, frame, texts) {
    const condition = texts ? conditionOf(texts) : undefined;
    const refined = (0, filters_1.listOf)(transforms).length > 0
        ? (0, filters_1.refine)(condition, transforms, { context: frame.options.context })
        : condition;
    if (refined) {
        frame.options.filter = refined;
    }
    else {
        delete frame.options.filter;
    }
}
