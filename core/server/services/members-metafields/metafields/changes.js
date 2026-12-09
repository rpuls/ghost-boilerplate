"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValuesWritten = exports.DefinitionsReordered = exports.DefinitionDeleted = exports.DefinitionEdited = exports.DefinitionsAdded = exports.DefinitionAdded = void 0;
const changes_1 = require("../../../lib/changes");
/** A definition was added, as one of the definitions a request added together. */
class DefinitionAdded extends (0, changes_1.Added)('DefinitionAdded') {
}
exports.DefinitionAdded = DefinitionAdded;
/** Definitions were added together, by one request. `changes` holds each, in the order given. */
class DefinitionsAdded extends (0, changes_1.Batch)('DefinitionsAdded') {
}
exports.DefinitionsAdded = DefinitionsAdded;
/**
 * A definition was edited, from the definition as it was to the definition as it is now. One
 * edit can rename it, change its type's settings, change what members may do with it, and
 * archive or restore it. Comparing `previous` with `next` says which. An edit that changes
 * nothing is not reported.
 */
class DefinitionEdited extends (0, changes_1.Edited)('DefinitionEdited') {
}
exports.DefinitionEdited = DefinitionEdited;
/** The definition was deleted for good, along with every value held for it. */
class DefinitionDeleted extends (0, changes_1.Deleted)('DefinitionDeleted') {
}
exports.DefinitionDeleted = DefinitionDeleted;
/**
 * A namespace's definitions were put in a new order. Each list is every definition in the
 * namespace, in the order it had.
 */
class DefinitionsReordered extends (0, changes_1.Edited)('DefinitionsReordered') {
    /** The namespace whose definitions were put in order. */
    namespace;
    constructor(namespace, previous, next) {
        super(previous, next);
        this.namespace = namespace;
    }
}
exports.DefinitionsReordered = DefinitionsReordered;
/**
 * One write of a member's or post's values, naming the fields it wrote and who wrote them, from
 * where. It is the change to the member or post, so the resource decides how it is recorded.
 */
class ValuesWritten {
    type = 'ValuesWritten';
    resourceId;
    origin;
    fields;
    at;
    constructor({ resourceId, origin, fields, at, }) {
        this.resourceId = resourceId;
        this.origin = origin;
        this.fields = fields;
        this.at = at;
    }
}
exports.ValuesWritten = ValuesWritten;
