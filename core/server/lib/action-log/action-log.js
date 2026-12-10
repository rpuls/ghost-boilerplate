"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActionLog = void 0;
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const date_1 = require("../db-types/date");
/**
 * Logs staff actions to the `actions` table, which Admin's History page reads.
 *
 * An action is part of the change it records, so it's written in the command's transaction: it's
 * kept when the change is kept and never without it. A failed write fails the command, and its
 * change rolls back.
 */
class ActionLog {
    /**
     * Logs an action by whoever `context` says is acting, in the command's transaction. Nothing is
     * logged when nobody is acting.
     */
    async record(transacting, context, row) {
        const { actor } = context;
        if (!actor) {
            return;
        }
        await transacting('actions').insert({
            // ObjectIds increase over time, which readers rely on to order actions within a second.
            id: new bson_objectid_1.default().toHexString(),
            resource_id: row.resourceId,
            resource_type: row.resourceType,
            actor_id: actor.id,
            actor_type: actor.type,
            event: row.event,
            context: contextOf(row, context.appInstallationId),
            created_at: (0, date_1.toDatabaseDate)(new Date()),
        });
    }
}
exports.ActionLog = ActionLog;
// Only the fields that carry meaning are stored, as Bookshelf's action log does.
function contextOf(row, appInstallationId) {
    const context = {
        ...(row.primaryName === undefined ? {} : { primary_name: row.primaryName }),
        ...withoutReservedKeys(row.context),
        ...(row.actionName === undefined ? {} : { action_name: row.actionName }),
        ...(row.count === undefined ? {} : { count: row.count }),
        ...(appInstallationId === undefined ? {} : { app_installation_id: appInstallationId }),
    };
    return Object.keys(context).length ? JSON.stringify(context) : null;
}
const RESERVED_KEYS = new Set([
    'primary_name',
    'action_name',
    'count',
    'app_installation_id',
]);
// The type already rules these out; this keeps an untyped caller from replacing them too.
function withoutReservedKeys(context = {}) {
    return Object.fromEntries(Object.entries(context).filter(([key]) => !RESERVED_KEYS.has(key)));
}
