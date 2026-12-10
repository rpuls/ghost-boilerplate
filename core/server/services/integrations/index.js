"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const service_1 = require("#support/service");
exports.default = (0, service_1.defineService)('Integrations', () => {
    const models = require('../../models');
    const createIntegrationsService = require('./integrations-service');
    return createIntegrationsService({
        IntegrationModel: models.Integration,
        ApiKeyModel: models.ApiKey,
    });
});
