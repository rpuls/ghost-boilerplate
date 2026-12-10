"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const service_1 = require("#support/service");
const action_log_1 = require("../../lib/action-log/action-log");
const segments_1 = require("../../lib/action-log/segments");
const ensure_transaction_1 = require("../../lib/ensure-transaction");
const tracing_1 = require("../../lib/tracing");
const service_2 = require("./service");
const tracking_1 = require("./tracking");
// Needs the database connection and the models, which boot has ready before initServices.
exports.default = (0, service_1.defineService)('Segments', () => {
    const db = require('../../data/db');
    const { Member } = require('../../models');
    const recordHistory = (0, segments_1.recordSegmentChanges)(new action_log_1.ActionLog());
    return new service_2.SegmentsService({
        knex: db.knex,
        tracking: (0, tracking_1.segmentsTracking)({ tracer: tracing_1.tracer }),
        // Each change is logged as a staff action inside the command that made it.
        onSegmentUpdated: recordHistory,
        // The members model compiles the filter as it does for the members list, so a segment's
        // members are the ones the members list shows for it.
        resolveMembersFilter: (filter, executor) => Member.resolveFilter({ filter, transacting: (0, ensure_transaction_1.transactionOf)(executor) }),
    });
});
