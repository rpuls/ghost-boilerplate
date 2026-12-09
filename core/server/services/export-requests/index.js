"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const service_1 = require("#support/service");
const export_requests_service_1 = require("./export-requests-service");
exports.default = (0, service_1.defineService)('Export Requests', ({ logging }) => {
    const config = require('../../../shared/config');
    const request = require('@tryghost/request');
    return new export_requests_service_1.ExportRequestsService({ config, logging, request });
});
