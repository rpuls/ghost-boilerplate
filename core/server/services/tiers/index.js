"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const service_1 = require("#support/service");
const requirements_1 = require("./requirements");
// Publishes the API and the cached tiers behind it together. The repository loads the tiers the
// first time one is read or saved, so building this reads nothing. Test fixtures reload the
// repository after inserting products. Boot sets up the custom fields services first, as tier
// requirements read which ports are bound to a custom field, and which field each names.
exports.default = (0, service_1.defineService)('Tiers', () => {
    const DomainEvents = require('@tryghost/domain-events');
    const { knex } = require('../../data/db');
    const models = require('../../models');
    const metafields = require('../members-metafields');
    const TierRepository = require('./tier-repository');
    const TiersAPI = require('./tiers-api');
    const { bindings } = metafields.booted();
    // Requirements are read fresh on every tier read that asks for them, while the tiers
    // themselves stay cached.
    const requirements = new requirements_1.TierRequirements({
        knex,
        // Tiers list a requirement's fields to anyone, so a port names its field as a member reads it.
        boundPorts: (ports, executor) => bindings.boundPorts(ports, { kind: 'member' }, executor),
        logging: logging_1.default,
    });
    const repository = new TierRepository({
        ProductModel: models.Product,
        DomainEvents,
        requirements,
    });
    const slugService = {
        async generate(input) {
            return models.Product.generateSlug(models.Product, input, {});
        },
    };
    const api = new TiersAPI({
        repository,
        slugService,
    });
    return { api, repository, requirements };
});
