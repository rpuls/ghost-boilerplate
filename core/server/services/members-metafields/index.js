"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.bindings = exports.activity = exports.values = exports.definitions = exports.fields = exports.namespaces = exports.callerOf = exports.MEMBER_ACCESS = exports.adminWriteOrigin = exports.refusalError = exports.changedForMembers = void 0;
exports.booted = booted;
exports.init = init;
const errors_1 = __importDefault(require("@tryghost/errors"));
const action_log_1 = require("../../lib/action-log/action-log");
const custom_fields_1 = require("../../lib/action-log/custom-fields");
const limits_1 = require("../../../composition/limits");
const member_activity_1 = require("./member-activity");
const members_resource_1 = require("./members-resource");
var members_resource_2 = require("./members-resource");
Object.defineProperty(exports, "changedForMembers", { enumerable: true, get: function () { return members_resource_2.changedForMembers; } });
const config_1 = require("./config");
const definition_limit_1 = require("./definition-limit");
const namespace_1 = require("./custom-fields/namespace");
const metafields_1 = require("./metafields/metafields");
const tracing_1 = require("../../lib/tracing");
const tracking_1 = require("./metafields/tracking");
var values_service_1 = require("./metafields/values-service");
Object.defineProperty(exports, "refusalError", { enumerable: true, get: function () { return values_service_1.refusalError; } });
var write_origin_1 = require("./write-origin");
Object.defineProperty(exports, "adminWriteOrigin", { enumerable: true, get: function () { return write_origin_1.adminWriteOrigin; } });
// The API a request came through decides which custom fields it can read and write. Every read
// and write takes one, so a new caller has to state which API it is rather than get a default.
var callers_1 = require("./callers");
Object.defineProperty(exports, "MEMBER_ACCESS", { enumerable: true, get: function () { return callers_1.MEMBER_ACCESS; } });
Object.defineProperty(exports, "callerOf", { enumerable: true, get: function () { return callers_1.callerOf; } });
/**
 * Boot builds these before any request is served, so a call before then is a wiring fault and
 * throws.
 */
function booted() {
    if (!exports.namespaces || !exports.definitions || !exports.values || !exports.bindings || !exports.activity) {
        throw new errors_1.default.IncorrectUsageError({
            message: 'Members metafields were used before boot initialised them.',
        });
    }
    return { namespaces: exports.namespaces, definitions: exports.definitions, values: exports.values, bindings: exports.bindings, activity: exports.activity };
}
function init() {
    // These are constructed together below, so checking all of them keeps the "all or
    // none" invariant explicit rather than trusting one to stand in for the rest.
    if (exports.namespaces && exports.fields && exports.definitions && exports.values && exports.bindings && exports.activity) {
        return;
    }
    const { knex } = require('../../data/db');
    // Resolved here, not in the service: reading config is this module's job, and
    // the service is handed a number. A getter rather than a value because the
    // ceiling is an operator setting that can change between requests, and a Ghost
    // container holds no state across them. It is Members' limit on each namespace's
    // fields, counted for each namespace alone.
    const config = require('../../../shared/config');
    const getMaxDefinitions = () => (0, config_1.resolveMaxDefinitions)(config.get('members:metafields:maxDefinitions'));
    // Each write of a member's values is recorded on the member's activity feed, inside the write.
    exports.activity = new member_activity_1.MemberMetafieldActivity({ knex });
    // A field type still in development can be created only where its Labs flag is on.
    const labs = require('../../../shared/labs');
    ({ namespaces: exports.namespaces, fields: exports.fields, definitions: exports.definitions, values: exports.values, bindings: exports.bindings } = (0, metafields_1.metafieldsFor)(members_resource_1.MEMBERS_RESOURCE, {
        knex,
        // Custom fields are the one namespace registered on members so far, and the only one anyone
        // can define fields in.
        namespaces: [(0, namespace_1.customFields)({ limitService: (0, limits_1.getLimitService)() })],
        // Nobody owns another namespace yet, so a field stored in one, as an app's would be, is
        // reached the way a custom field is, by its member access. An app that owns its namespace
        // will state its own access.
        unowned: namespace_1.CUSTOM_FIELDS_ACCESS,
        definitionLimit: (0, definition_limit_1.definitionLimit)(getMaxDefinitions),
        maxDefinitions: getMaxDefinitions,
        internal: { kind: 'internal' },
        // Each change to a definition is logged as a staff action inside the command that made it.
        onDefinitionUpdated: (0, custom_fields_1.recordMemberDefinitionChanges)(new action_log_1.ActionLog()),
        onValuesWritten: exports.activity.record,
        tracking: (0, tracking_1.metafieldsTracking)({ tracer: tracing_1.tracer, meter: tracing_1.meter }),
        labs,
    }));
}
