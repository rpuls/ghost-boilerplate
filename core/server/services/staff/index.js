"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const errors_1 = require("@tryghost/errors");
const service_1 = require("#support/service");
const email_template_files_1 = require("./email-template-files");
const TEMPLATE_DIRECTORY = node_path_1.default.join(__dirname, 'email-templates');
// The event bus cannot remove a handler, so a failed subscribeEvents() leaves the
// handlers it already registered. Refuse a retry instead of registering them twice.
let partiallySubscribed = false;
exports.default = (0, service_1.defineService)('Staff', () => {
    if (partiallySubscribed) {
        throw new errors_1.IncorrectUsageError({
            message: 'Staff notifications were partly subscribed by an earlier failed init(). Restart Ghost.',
        });
    }
    const StaffService = require('./staff-service');
    const DomainEvents = require('@tryghost/domain-events');
    const logging = require('@tryghost/logging');
    const labs = require('../../../shared/labs');
    const models = require('../../models');
    const memberAttribution = require('../member-attribution').default;
    const { GhostMailer } = require('../../lib/mail');
    const settingsCache = require('../../../shared/settings-cache');
    const urlUtils = require('../../../shared/url-utils').default;
    const { blogIcon } = require('../../lib/image');
    const settingsHelpers = require('../settings-helpers');
    const { MemberCreatedEvent, SubscriptionActivatedEvent, SubscriptionCancelledEvent, } = require('../../../shared/events');
    const MilestoneCreatedEvent = require('../milestones/milestone-created-event');
    const service = new StaffService({
        logging,
        models,
        mailer: new GhostMailer(),
        settingsHelpers,
        settingsCache,
        urlUtils,
        blogIcon,
        DomainEvents,
        // Boot awaits member attribution first; Staff keeps this instance.
        memberAttributionService: memberAttribution.service,
        labs,
        events: {
            MemberCreatedEvent,
            SubscriptionActivatedEvent,
            SubscriptionCancelledEvent,
            MilestoneCreatedEvent,
        },
        // Reads are confined to the fixed staff template files in this directory.
        templateFiles: (0, email_template_files_1.createStaffEmailTemplateFiles)({
            readFile: (file) => node_fs_1.default.promises.readFile(node_path_1.default.join(TEMPLATE_DIRECTORY, file), 'utf8'),
            readFileSync: (file) => node_fs_1.default.readFileSync(node_path_1.default.join(TEMPLATE_DIRECTORY, file), 'utf8'),
        }),
    });
    try {
        service.subscribeEvents();
    }
    catch (error) {
        partiallySubscribed = true;
        throw error;
    }
    return service;
});
