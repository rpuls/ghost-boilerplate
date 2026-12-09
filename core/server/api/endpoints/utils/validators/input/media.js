"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const limits_1 = require("../../../../../../composition/limits");
module.exports = {
    async upload(apiConfig, frame) {
        await (0, limits_1.getLimitService)().errorIfIsOverLimit('uploads', { currentCount: frame.file.size });
    },
    async uploadThumbnail(apiConfig, frame) {
        await (0, limits_1.getLimitService)().errorIfIsOverLimit('uploads', { currentCount: frame.file.size });
    },
};
