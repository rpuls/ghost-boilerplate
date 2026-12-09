"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const job_1 = require("../../services/jobs-service/job");
class ClearExpiredAuthRowsJob extends job_1.Job {
    static type = 'clear-expired-auth-rows';
}
exports.default = ClearExpiredAuthRowsJob;
