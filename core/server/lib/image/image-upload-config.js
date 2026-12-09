"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyImageUploadConfig = applyImageUploadConfig;
const logging_1 = __importDefault(require("@tryghost/logging"));
const image_content_1 = require("./image-content");
const image_decoders_1 = require("./image-decoders");
/**
 * Applies the `uploads` config to image handling. Call it once at startup, before anything can
 * process an image.
 *
 * Image processing is limited to the configured image formats. Image uploads can only be stored
 * as image types, so any other configured content type is pointed out, since it will be ignored.
 *
 * @returns the allowed loaders
 */
function applyImageUploadConfig(uploads) {
    const loaders = (0, image_decoders_1.restrictImageDecoders)(image_content_1.IMAGE_UPLOAD_TYPES.flatMap((type) => uploads[type]?.extensions ?? []));
    for (const type of image_content_1.IMAGE_UPLOAD_TYPES) {
        const ignored = (0, image_content_1.getIgnoredImageContentTypes)(uploads[type]?.contentTypes ?? []);
        if (ignored.length > 0) {
            logging_1.default.warn(`Ignoring uploads.${type}.contentTypes that are not image types: ${ignored.join(', ')}`);
        }
    }
    return loaders;
}
