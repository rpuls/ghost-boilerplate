"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminWriteOrigin = adminWriteOrigin;
const actor_1 = require("../../lib/actor");
/**
 * Who made a write through the Admin API and where, read the same way as `actingContext`, so
 * the values a request writes and the history it records name the same writer. Null when
 * nobody is acting, which no Admin API write should be.
 */
function adminWriteOrigin(context) {
    const identity = (0, actor_1.readFrameIdentity)(context);
    const actor = (0, actor_1.actorFrom)(identity);
    if (!actor) {
        return null;
    }
    if (actor.type === 'integration') {
        return { writtenBy: { type: 'integration', id: actor.id }, source: 'admin_api' };
    }
    // A staff token authenticates as its user but is a call to the API, not a visit to Admin.
    return {
        writtenBy: { type: 'user', id: actor.id },
        source: identity.viaApiKey ? 'admin_api' : 'admin',
    };
}
