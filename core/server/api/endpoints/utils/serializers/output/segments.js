"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const serializers_1 = require("../../../../../services/segments/serializers");
const serializeOne = (segment, _apiConfig, frame) => {
    frame.response = serializers_1.toSegmentsResponse.parse([segment]);
};
const serializeMany = (segments, _apiConfig, frame) => {
    frame.response = serializers_1.toSegmentsResponse.parse(segments);
};
// module.exports (not export): the API framework loads serializers via require(). The endpoint ->
// serializer mapping lives here; the response shaping lives with the segments service.
module.exports = {
    browse: serializeMany,
    reorder: serializeMany,
    read: serializeOne,
    add: serializeOne,
    edit: serializeOne,
};
