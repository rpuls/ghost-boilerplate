"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emailTracking = emailTracking;
function emailTracking({ tracer, segmentsIn, }) {
    return {
        prepareAudience(recipientFilter, run) {
            return tracer.track('email.prepare_audience', (span) => {
                span.setAttribute('segments', segmentsIn(recipientFilter ?? '').length);
                return run();
            });
        },
    };
}
