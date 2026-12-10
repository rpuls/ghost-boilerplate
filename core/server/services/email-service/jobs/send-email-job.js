"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const job_1 = require("../../jobs-service/job");
class SendEmailJob extends job_1.Job {
    static type = 'send-email';
    // A replay is safe: the send job checks the email's post and age itself, the
    // status lock only takes a `pending` email, and the boot scan leaves alone
    // any email whose send job is still in the outbox.
    static replayAfterRestart = true;
    emailId;
    constructor({ emailId, requestedAt }) {
        super();
        this.emailId = emailId;
        if (requestedAt !== undefined) {
            this.requestedAt = requestedAt;
        }
    }
}
exports.default = SendEmailJob;
