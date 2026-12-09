"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const service_1 = require("#support/service");
const action_log_1 = require("../../lib/action-log/action-log");
const gift_links_1 = require("../../lib/action-log/gift-links");
const service_2 = require("./service");
// Constructed by init() at boot, not at import: knex is only available once the DB has connected.
exports.default = (0, service_1.defineService)('Gift Links', () => {
    const { knex } = require('../../data/db');
    // Each change is logged as a staff action inside the command that made it.
    return new service_2.GiftLinksService({ knex, onGiftLinkUpdated: (0, gift_links_1.recordGiftLinkChanges)(new action_log_1.ActionLog()) });
});
