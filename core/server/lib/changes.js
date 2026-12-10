"use strict";
// The classes a service extends to say what a command changed, in the service's own terms.
//
// A change has two layers. `verb` is what happened to the object the service owns: it was added,
// edited or deleted. `type` is the service's own name for what happened, such as "GiftLinkReset".
// Whoever is told can handle any edit by its verb without knowing a service's names, or one kind
// of change by its type.
//
// The name decides the verb, so a service declares each change once, as a class that extends the
// verb's class and gives it the change's name:
//
//     export class GiftLinkReset extends Edited('GiftLinkReset')<Post> {}
//
// A command then only names the change it made: `new GiftLinkReset(previous, next)`.
//
// A change holds data and nothing else. Whoever is told reads its `type` and `verb`, and never
// asks `instanceof`, so a change is read the same way once it has been stored and read back, or
// when the module that declares it has been loaded twice.
//
// A service reports a change by calling a function it is given, inside the command's
// transaction, so whatever that function writes is saved with the change. Nothing is published
// or subscribed to.
Object.defineProperty(exports, "__esModule", { value: true });
exports.Added = Added;
exports.Edited = Edited;
exports.Deleted = Deleted;
exports.Batch = Batch;
/**
 * The class a change named `type` extends when a domain object was added. `next` is the object
 * as it was added.
 */
function Added(type) {
    return class {
        type = type;
        verb = 'added';
        next;
        constructor(next) {
            this.next = next;
        }
    };
}
/**
 * The class a change named `type` extends when a domain object was edited, from `previous` to
 * `next`.
 */
function Edited(type) {
    return class {
        type = type;
        verb = 'edited';
        previous;
        next;
        constructor(previous, next) {
            this.previous = previous;
            this.next = next;
        }
    };
}
/**
 * The class a change named `type` extends when a domain object was deleted. `previous` is the
 * object as it was before.
 */
function Deleted(type) {
    return class {
        type = type;
        verb = 'deleted';
        previous;
        constructor(previous) {
            this.previous = previous;
        }
    };
}
/**
 * The class a change named `type` extends when one command changed many domain objects. A batch
 * is an envelope: it has a name of its own and holds the change to each object, in the order
 * they were made, each with its own verb. Whoever is told knows it was one act before deciding
 * what to do about each object, or about all of them at once.
 */
function Batch(type) {
    return class {
        type = type;
        changes;
        constructor(changes) {
            this.changes = changes;
        }
    };
}
