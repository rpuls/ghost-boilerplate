"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LabelAddedToMembersEvent = void 0;
class LabelAddedToMembersEvent {
    timestamp = new Date();
    data;
    constructor(options) {
        this.data = { ...options, memberIds: [...options.memberIds] };
    }
}
exports.LabelAddedToMembersEvent = LabelAddedToMembersEvent;
