"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.init = void 0;
exports.getNewsletters = getNewsletters;
exports.getAutomations = getAutomations;
exports.getGifts = getGifts;
const strict_1 = __importDefault(require("node:assert/strict"));
const email_analytics_service_wrapper_1 = require("./email-analytics-service-wrapper");
// @ts-expect-error This module lacks type definitions.
const newsletter_email_analytics_batch_processor_1 = require("./newsletter-email-analytics-batch-processor");
// @ts-expect-error This module lacks type definitions.
const newsletter_email_analytics_batch_processor_2 = require("./newsletter-email-analytics-batch-processor");
// @ts-expect-error This module lacks type definitions.
const newsletter_email_event_storage_1 = __importDefault(require("../email-service/newsletter-email-event-storage"));
// @ts-expect-error This module lacks type definitions.
const email_event_processor_1 = __importDefault(require("../email-service/email-event-processor"));
const queries_1 = require("./lib/queries");
const constants_1 = require("../member-welcome-emails/constants");
const automation_email_analytics_batch_processor_1 = require("./automation-email-analytics-batch-processor");
const gift_email_analytics_batch_processor_1 = require("./gift-email-analytics-batch-processor");
const constants_2 = require("../gifts/constants");
const email_analytics_fetch_latest_job_1 = __importDefault(require("./jobs/email-analytics-fetch-latest-job"));
const email_analytics_automation_fetch_latest_job_1 = __importDefault(require("./jobs/email-analytics-automation-fetch-latest-job"));
const email_analytics_gift_fetch_latest_job_1 = __importDefault(require("./jobs/email-analytics-gift-fetch-latest-job"));
let newsletters;
let automations;
let gifts;
function getNewsletters() {
    (0, strict_1.default)(newsletters, 'Newsletter email analytics should be initialized');
    return newsletters;
}
function getAutomations() {
    (0, strict_1.default)(automations, 'Automation email analytics should be initialized');
    return automations;
}
function getGifts() {
    (0, strict_1.default)(gifts, 'Gift email analytics should be initialized');
    return gifts;
}
function registerShutdownTasks(ghostServer) {
    if (!ghostServer) {
        return;
    }
    for (const [name, wrapper] of [
        ['newsletters', newsletters],
        ['automations', automations],
        ['gifts', gifts],
    ]) {
        ghostServer.registerPreStopTask(() => wrapper?.onPreStop(), `Email analytics: ${name} (stop fetching)`);
    }
}
const init = ({ automationsApi, config, db, domainEvents, emailSuppressionList, ghostServer, giftDeliveryService, membersRepository, models: { Email, EmailRecipientFailure, EmailSpamComplaintEvent }, metrics, prometheusClient, settingsCache, }) => {
    if (newsletters) {
        // An in-process restart (test harness) keeps these instances but boots a
        // new server, whose stop must signal them and whose start re-arms them.
        for (const wrapper of [newsletters, automations, gifts]) {
            wrapper?.onStart();
        }
        registerShutdownTasks(ghostServer);
        return;
    }
    const queries = new queries_1.Queries(db.knex);
    const newsletterEmailEventProcessor = new email_event_processor_1.default({
        domainEvents,
        db,
        eventStorage: new newsletter_email_event_storage_1.default({
            config,
            db,
            membersRepository,
            models: {
                Email,
                EmailRecipientFailure,
                EmailSpamComplaintEvent,
            },
            emailSuppressionList,
            prometheusClient,
        }),
        prometheusClient,
    });
    const newsletterMailgunTags = ['bulk-email'];
    const automationMailgunTags = [constants_1.AUTOMATION_EMAIL_TAG];
    const giftMailgunTags = [constants_2.GIFT_DELIVERY_EMAIL_TAG];
    const mailgunTagFromConfig = config.get('bulkEmail:mailgun:tag');
    if (mailgunTagFromConfig) {
        newsletterMailgunTags.push(mailgunTagFromConfig);
        automationMailgunTags.push(mailgunTagFromConfig);
        giftMailgunTags.push(mailgunTagFromConfig);
    }
    prometheusClient?.registerCounter({
        name: newsletter_email_analytics_batch_processor_1.AGGREGATE_MEMBER_STATS_METRIC_NAME,
        help: 'Count of member stats aggregations',
    });
    newsletters = new email_analytics_service_wrapper_1.EmailAnalyticsServiceWrapper({
        logName: 'newsletters',
        jobType: email_analytics_fetch_latest_job_1.default.type,
        config,
        queries,
        mailgunTags: newsletterMailgunTags,
        jobNames: {
            latestNonOpened: 'email-analytics-latest-others',
            missing: 'email-analytics-missing',
            latestOpened: 'email-analytics-latest-opened',
            scheduled: 'email-analytics-scheduled',
        },
        cursorSeed: {
            tableName: 'email_recipients',
            eventColumns: {
                delivered: 'delivered_at',
                opened: 'opened_at',
                failed: 'failed_at',
            },
        },
        metrics,
        settingsCache,
        createEventProcessor: () => new newsletter_email_analytics_batch_processor_2.NewsletterEmailAnalyticsBatchProcessor({
            config,
            emailEventProcessor: newsletterEmailEventProcessor,
            prometheusClient,
            queries,
        }),
    });
    automations = new email_analytics_service_wrapper_1.EmailAnalyticsServiceWrapper({
        logName: 'automations',
        jobType: email_analytics_automation_fetch_latest_job_1.default.type,
        config,
        queries,
        mailgunTags: automationMailgunTags,
        jobNames: {
            latestNonOpened: 'email-analytics-automation-latest-others',
            missing: 'email-analytics-automation-missing',
            latestOpened: 'email-analytics-automation-latest-opened',
            scheduled: 'email-analytics-automation-scheduled',
        },
        cursorSeed: {
            tableName: 'automated_email_recipients',
            eventColumns: {
                delivered: 'delivered_at',
                opened: 'opened_at',
            },
        },
        metrics,
        settingsCache,
        createEventProcessor: () => new automation_email_analytics_batch_processor_1.AutomationEmailAnalyticsBatchProcessor({
            automationsApi,
        }),
    });
    gifts = new email_analytics_service_wrapper_1.EmailAnalyticsServiceWrapper({
        logName: 'gifts',
        jobType: email_analytics_gift_fetch_latest_job_1.default.type,
        config,
        queries,
        mailgunTags: giftMailgunTags,
        jobNames: {
            latestNonOpened: 'email-analytics-gifts-latest-others',
            missing: 'email-analytics-gifts-missing',
            latestOpened: 'email-analytics-gifts-latest-opened',
            scheduled: 'email-analytics-gifts-scheduled',
        },
        cursorSeed: {
            tableName: 'gift_deliveries',
            eventColumns: {
                delivered: 'outcome_at',
                failed: 'outcome_at',
            },
        },
        metrics,
        settingsCache,
        createEventProcessor: () => new gift_email_analytics_batch_processor_1.GiftEmailAnalyticsBatchProcessor({ giftDeliveryService }),
    });
    registerShutdownTasks(ghostServer);
};
exports.init = init;
