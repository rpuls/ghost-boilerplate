"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.segmentsTracking = segmentsTracking;
const errors_1 = __importDefault(require("@tryghost/errors"));
const errors_2 = require("./errors");
/** The name of the span for each command that changes a segment. */
const CHANGE_SPANS = {
    add: 'segments.add',
    edit: 'segments.edit',
    reorder: 'segments.reorder',
    delete: 'segments.delete',
};
function segmentsTracking({ tracer }) {
    return {
        /**
         * Records one span for each command that changes a segment. When the command opens its own
         * transaction, the span includes the commit. When
         * the command joins the caller's transaction, the span ends before the caller commits, so a
         * change the caller then rolls back is still recorded as a success.
         */
        change(command, run) {
            return tracer.track(CHANGE_SPANS[command], async (span) => {
                try {
                    return await run({
                        unchanged() {
                            span.setAttribute('unchanged', true);
                        },
                        editing(previous, next) {
                            if (previous.name !== next.name) {
                                span.setAttribute('renamed', true);
                            }
                            if (previous.filter !== next.filter) {
                                span.setAttribute('conditions_changed', true);
                            }
                        },
                    });
                }
                catch (err) {
                    if (err instanceof errors_2.SegmentError || err instanceof errors_2.SegmentNotFoundError) {
                        span.setAttribute('rejection', err.reason);
                    }
                    else if (err instanceof errors_1.default.ValidationError) {
                        span.setAttribute('rejection', 'invalid');
                    }
                    throw err;
                }
            });
        },
    };
}
