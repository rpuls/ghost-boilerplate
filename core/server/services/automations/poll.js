"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.poll = void 0;
const strict_1 = __importDefault(require("node:assert/strict"));
const mailgun_error_1 = require("../../lib/mailgun/mailgun-error");
const logging_1 = __importDefault(require("@tryghost/logging"));
const errors_1 = __importDefault(require("@tryghost/errors"));
const collections_1 = require("#support/collections");
const constants_1 = require("./constants");
const date_min_1 = require("./util/date-min");
const email_hold_1 = require("./util/email-hold");
// @ts-expect-error Models currently lack type definitions.
const models_1 = require("../../models");
const settings_cache_1 = __importDefault(require("../../../shared/settings-cache"));
const groupByStepType = (steps) => {
    const emails = [];
    const waits = [];
    for (const step of steps) {
        switch (step.type) {
            case 'send_email':
                emails.push(step);
                break;
            case 'wait':
                waits.push(step);
                break;
            default: {
                const _exhaustive = step;
                throw new errors_1.default.InternalServerError({
                    message: `Unexpected automation step ${_exhaustive}`,
                });
            }
        }
    }
    return { emails, waits };
};
const getExpectedMemberStatus = (rule) => {
    const triggerType = rule.trigger_type;
    switch (triggerType) {
        case 'free_signup':
            return 'free';
        case 'paid_subscription_started':
            return 'paid';
        case 'paid_subscription_changed':
            return rule.scope === 'free' ? 'free' : 'paid';
        case 'label_added':
            return 'any';
        default: {
            const _exhaustive = triggerType;
            throw new errors_1.default.InternalServerError({
                message: `Unexpected automation trigger type: ${_exhaustive}`,
            });
        }
    }
};
const doesMemberMatchTriggerRuleStatus = (member, rule) => {
    const expectedMemberStatus = getExpectedMemberStatus(rule);
    const actualMemberStatus = member.get('status');
    switch (expectedMemberStatus) {
        case 'free':
            if (actualMemberStatus !== 'free') {
                return false;
            }
            break;
        case 'paid':
            if (actualMemberStatus !== 'paid' && actualMemberStatus !== 'gift') {
                return false;
            }
            break;
        case 'any':
            return true;
        default: {
            const _exhaustive = expectedMemberStatus;
            throw new errors_1.default.InternalServerError({
                message: `Unexpected expected member status: ${_exhaustive}`,
            });
        }
    }
    return true;
};
const doesMemberMatchTriggerRuleScope = (member, rule) => {
    switch (rule.scope) {
        case null:
        case 'any_paid_tier':
        case 'free':
            return true;
        case 'specific_paid_tier':
            return member.related('products').models.some((tier) => tier.id === rule.product_id);
        default: {
            const _exhaustive = rule;
            throw new errors_1.default.InternalServerError({ message: `Unexpected rule: ${_exhaustive}` });
        }
    }
};
/**
 * Run a function for a step. If that function fails, log an error and return null.
 */
const runStepFn = async (step, fn) => {
    try {
        return await fn();
    }
    catch (err) {
        logging_1.default.error({
            err,
            system: {
                event: 'automations.poll.step_failed',
                step_id: step.id,
            },
        }, `[AUTOMATIONS] Failed to process automation step ${step.id}`);
        return null;
    }
};
const markMaxAttemptsExceeded = async (automationsApi, step) => {
    await automationsApi.markStepTerminal(step, 'failed');
    logging_1.default.warn({
        system: {
            event: 'automations.poll.max_attempts',
            step_id: step.id,
        },
    }, `[AUTOMATIONS] Step ${step.id} exceeded max attempts`);
};
const handleStepExecutionFailure = async ({ automationsApi, err, step, }) => {
    logging_1.default.error({
        err: (0, mailgun_error_1.getMailgunError)(err),
        system: {
            event: 'automations.poll.step_execution_failed',
            step_id: step.id,
        },
    }, `[AUTOMATIONS] Failed to execute automation step ${step.id}`);
    if (step.step_attempts < constants_1.MAX_ATTEMPTS) {
        const retryAt = new Date(Date.now() + constants_1.RETRY_DELAY_MS);
        const didRetry = await automationsApi.retryStep(step, retryAt);
        if (didRetry) {
            return retryAt;
        }
    }
    else {
        await markMaxAttemptsExceeded(automationsApi, step);
    }
    return null;
};
/**
 * Runs the checks every step must pass, such as "is this automation still active?".
 *
 * If checks fail, updates the step and returns null.
 *
 * If checks succeed, updates the step and returns the associated member model.
 */
const checkStep = async (automationsApi, step) => {
    if (step.automation_status !== 'active') {
        await automationsApi.markStepTerminal(step, 'automation disabled');
        return null;
    }
    if (step.step_attempts > constants_1.MAX_ATTEMPTS) {
        await markMaxAttemptsExceeded(automationsApi, step);
        return null;
    }
    if (!step.member_id) {
        await automationsApi.markStepTerminal(step, 'member unsubscribed');
        return null;
    }
    // For paid_subscription_changed triggers, only the destination rules determine whether the run continues.
    // Other trigger types have no 'from' rules, so this filter leaves them unchanged.
    const rulesToCheck = step.automation_trigger_rules.filter((rule) => rule.direction !== 'from');
    const labelRule = rulesToCheck.find((rule) => rule.trigger_type === 'label_added');
    const memberRelationsToLoad = [];
    if (step.type === 'send_email') {
        memberRelationsToLoad.push('newsletters');
    }
    if (rulesToCheck.some((rule) => rule.scope === 'specific_paid_tier')) {
        memberRelationsToLoad.push('products');
    }
    if (labelRule) {
        memberRelationsToLoad.push('labels');
    }
    const member = (await models_1.Member.findOne({ id: step.member_id }, { withRelated: memberRelationsToLoad }));
    if (!member) {
        // It's possible that the member was deleted between the time the step was fetched and now, though it's
        // unlikely. That's why we log a warning, not an error.
        logging_1.default.warn({
            system: {
                event: 'automations.poll.member_missing',
                member_id: step.member_id,
                step_id: step.id,
            },
        }, `[AUTOMATIONS] Member ${step.member_id} for step ${step.id} doesn't exist`);
        await automationsApi.markStepTerminal(step, 'member unsubscribed');
        return null;
    }
    // The member exists, but do they still match the trigger rules for this automation?
    if (labelRule &&
        !member.related('labels').models.some((label) => label.id === labelRule.label_id)) {
        await automationsApi.markStepTerminal(step, 'member label removed');
        return null;
    }
    let matchingRule;
    let stillMatchesStatus = false;
    for (const rule of rulesToCheck) {
        if (!doesMemberMatchTriggerRuleStatus(member, rule)) {
            continue;
        }
        stillMatchesStatus = true;
        if (doesMemberMatchTriggerRuleScope(member, rule)) {
            matchingRule = rule;
            break;
        }
    }
    if (!matchingRule) {
        await automationsApi.markStepTerminal(step, stillMatchesStatus ? 'member changed tier' : 'member changed status');
        return null;
    }
    return member;
};
const finishStep = async (automationsApi, step) => {
    let nextReadyAt;
    try {
        nextReadyAt = await automationsApi.finishStepAndEnqueueNext(step);
    }
    catch (err) {
        return await handleStepExecutionFailure({ automationsApi, err, step });
    }
    logging_1.default.info({
        system: {
            event: 'automations.poll.step_completed',
            step_id: step.id,
        },
    }, `[AUTOMATIONS] Completed automation step ${step.id}`);
    return nextReadyAt;
};
/**
 * Runs wait steps.
 *
 * Resolves with the earliest time we should poll.
 */
const processWaitSteps = async (automationsApi, steps) => {
    const nextReadyAts = await Promise.all(steps.map((step) => runStepFn(step, async () => {
        const member = await checkStep(automationsApi, step);
        if (!member) {
            return null;
        }
        return await finishStep(automationsApi, step);
    })));
    return (0, date_min_1.dateMin)(...nextReadyAts);
};
/**
 * Does this user have automation emails enabled?
 *
 * Should only be called if the `newsletters` relation is loaded.
 */
const hasUpdatesAndAnnouncementsEnabled = (member) => {
    const preference = member.get('enable_updates_and_announcements');
    if (preference !== null) {
        return preference;
    }
    const isSubscribedToAnyNewsletters = member.related('newsletters').models.length > 0;
    return isSubscribedToAnyNewsletters;
};
/**
 * Resolves to an email that should be sent, or a time to retry if something
 * failed, or an all-null result if the member has unsubscribed.
 */
const prepareEmailSend = async (automationsApi, step) => {
    const member = await checkStep(automationsApi, step);
    if (!member) {
        return { emailSend: null, retryAt: null };
    }
    (0, strict_1.default)(step.member_id, `Checked step ${step.id} has no member`);
    try {
        if (!hasUpdatesAndAnnouncementsEnabled(member)) {
            await automationsApi.markStepTerminal(step, 'member unsubscribed');
            return { emailSend: null, retryAt: null };
        }
        return {
            emailSend: {
                step,
                memberId: step.member_id,
                // Note that we don't use `automation_run.member_email` here. That's only for the historical record, not for functionality.
                member: {
                    email: member.get('email'),
                    name: member.get('name'),
                    uuid: member.get('uuid'),
                },
            },
            retryAt: null,
        };
    }
    catch (err) {
        return {
            emailSend: null,
            retryAt: await handleStepExecutionFailure({ automationsApi, err, step }),
        };
    }
};
const prepareEmailSends = async (automationsApi, steps) => {
    const emailSends = [];
    const retryAts = [];
    await Promise.all(steps.map((step) => runStepFn(step, async () => {
        const { retryAt, emailSend } = await prepareEmailSend(automationsApi, step);
        if (retryAt) {
            retryAts.push(retryAt);
        }
        if (emailSend) {
            emailSends.push(emailSend);
        }
    })));
    return { emailSends, retryAts };
};
const recordEmailSent = async (automationsApi, { step, memberId, member }, options) => {
    try {
        await automationsApi.recordEmailSent({
            automationActionRevisionId: step.automation_action_revision_id,
            automationRunStepId: step.id,
            memberEmail: member.email,
            memberId,
            memberName: member.name,
            memberUuid: member.uuid,
            ...options,
        });
    }
    catch (err) {
        logging_1.default.error({
            err,
            system: {
                event: 'automations.poll.recipient_persistence_failed',
                member_id: memberId,
                step_id: step.id,
            },
        }, `[AUTOMATIONS] Failed to record automated email recipient for step ${step.id}`);
    }
};
/**
 * If an email sent successfully, record that. If the email didn't succeed, mark the step failed.
 *
 * Returns the next time we should poll for this step.
 */
const settleEmailStep = async (automationsApi, emailSendResult) => {
    const { step } = emailSendResult.emailSend;
    if (emailSendResult.sent) {
        await recordEmailSent(automationsApi, emailSendResult.emailSend, emailSendResult.toRecord);
        return await finishStep(automationsApi, step);
    }
    else {
        return await handleStepExecutionFailure({
            automationsApi,
            err: emailSendResult.err,
            step,
        });
    }
};
/**
 * Chunk email sends into batches. Each batch corresponds to one Mailgun call.
 */
const batchEmailSends = (sends, batchSize) => {
    const batchesByRevision = new collections_1.AutoFillingMap(() => []);
    for (const send of sends) {
        const address = send.member.email.toLowerCase();
        const revisionId = send.step.automation_action_revision_id;
        const batches = batchesByRevision.get(revisionId);
        let batch = batches.find((b) => b.sends.length < batchSize && !b.addresses.has(address));
        if (!batch) {
            batch = { sends: [], addresses: new Set() };
            batches.push(batch);
        }
        batch.sends.push(send);
        batch.addresses.add(address);
    }
    return [...batchesByRevision.values()].flat().map((batch) => batch.sends);
};
const sendEmailBatch = async ({ batch, memberWelcomeEmailService, trackClicks, trackOpens, }) => {
    const [firstSend] = batch;
    (0, strict_1.default)(firstSend, 'Email batch should not be empty');
    const { step: firstStep } = firstSend;
    let sendResults;
    try {
        sendResults = await memberWelcomeEmailService.sendAutomationEmailBatch({
            email: {
                designSettingId: firstStep.email_design_setting_id,
                lexical: firstStep.email_lexical,
                subject: firstStep.email_subject,
            },
            automationActionRevisionId: firstStep.automation_action_revision_id,
            trackOpens,
            trackClicks,
            recipients: batch.map(({ step, member }) => ({ stepId: step.id, member })),
        });
    }
    catch (err) {
        return batch.map((emailSend) => ({ emailSend, sent: false, err }));
    }
    return batch.map((emailSend) => {
        const sendResult = sendResults.get(emailSend.step.id);
        if (!sendResult) {
            const err = new errors_1.default.InternalServerError({
                message: `Missing send result for step ${emailSend.step.id}`,
            });
            return { emailSend, sent: false, err };
        }
        const { mailgunMessageId } = sendResult;
        return {
            emailSend,
            sent: true,
            toRecord: {
                ...(mailgunMessageId ? { mailgunMessageId } : {}),
                trackClicks,
                // Only Mailgun sends can produce open events for automation emails.
                trackOpens: trackOpens && Boolean(mailgunMessageId),
            },
        };
    });
};
/** Send emails and record that their steps are finished. */
const sendEmails = async ({ automationsApi, memberWelcomeEmailService, emailSends, isEmailVerificationRequired, }) => {
    if (emailSends.length === 0) {
        return { nextReadyAts: [], sentWithMailgun: false };
    }
    const settle = (sendResults) => Promise.all(sendResults.map((sendResult) => runStepFn(sendResult.emailSend.step, () => settleEmailStep(automationsApi, sendResult))));
    const markAllFailed = async (err) => ({
        nextReadyAts: await settle(emailSends.map((emailSend) => ({ emailSend, sent: false, err }))),
        sentWithMailgun: false,
    });
    let recheckAt;
    try {
        recheckAt = await (0, email_hold_1.getEmailHoldRecheckAt)(isEmailVerificationRequired);
    }
    catch (err) {
        return await markAllFailed(err);
    }
    if (recheckAt) {
        await Promise.all(emailSends.map(({ step }) => runStepFn(step, () => automationsApi.deferStep(step, recheckAt))));
        return { nextReadyAts: [recheckAt], sentWithMailgun: false };
    }
    let batches;
    let trackClicks;
    let trackOpens;
    try {
        batches = batchEmailSends(emailSends, memberWelcomeEmailService.getBatchSize());
        trackClicks = Boolean(settings_cache_1.default.get('email_track_clicks'));
        trackOpens = Boolean(settings_cache_1.default.get('email_track_opens'));
    }
    catch (err) {
        return await markAllFailed(err);
    }
    const batchResults = await Promise.all(batches.map(async (batch) => {
        const sendResults = await sendEmailBatch({
            batch,
            memberWelcomeEmailService,
            trackClicks,
            trackOpens,
        });
        const nextReadyAts = await settle(sendResults);
        const sentWithMailgun = sendResults.some((sendResult) => sendResult.sent && Boolean(sendResult.toRecord.mailgunMessageId));
        return { nextReadyAts, sentWithMailgun };
    }));
    return {
        nextReadyAts: batchResults.flatMap(({ nextReadyAts }) => nextReadyAts),
        sentWithMailgun: batchResults.some(({ sentWithMailgun }) => sentWithMailgun),
    };
};
/**
 * Runs email steps.
 *
 * Resolves with the earliest time we should poll.
 */
const processEmailSteps = async ({ automationsApi, memberWelcomeEmailService, scheduleAutomationEmailAnalyticsJob, steps, isEmailVerificationRequired, }) => {
    const { emailSends, retryAts } = await prepareEmailSends(automationsApi, steps);
    const sent = await sendEmails({
        automationsApi,
        memberWelcomeEmailService,
        emailSends,
        isEmailVerificationRequired,
    });
    if (sent.sentWithMailgun) {
        try {
            await scheduleAutomationEmailAnalyticsJob();
        }
        catch (err) {
            logging_1.default.error({
                err,
                system: {
                    event: 'automations.poll.analytics_scheduling_failed',
                },
            }, '[AUTOMATIONS] Failed to schedule email analytics job');
        }
    }
    return (0, date_min_1.dateMin)(...retryAts, ...sent.nextReadyAts);
};
const poll = async ({ automationsApi, enqueueAnotherPollAt, scheduleAutomationEmailAnalyticsJob, memberWelcomeEmailService, isEmailVerificationRequired, }) => {
    const { steps, nextStepReadyAt } = await automationsApi.fetchAndLockSteps(constants_1.MAX_STEPS_PER_POLL);
    // tl;dr: this may enqueue 1 unnecessary poll. That's worth it.
    //
    // If the poll claimed the most steps it can, that means one of two things:
    //
    // 1. The number of remaining steps after this poll is positive. In other
    //    words, this poll doesn't cover everything.
    // 2. The number of remaining steps after this poll is 0. In other words,
    //    this is the last poll (for now).
    //
    // With the current design, we can't tell the difference! That is suboptimal.
    //
    // We *could* fix this by doing another query. But we don't because:
    //
    // - for most polls, we'd be doing an unnecessary query
    // - unnecessary polls do not impact correctness. At worst, they are a waste
    // - it would add complexity
    const fullClaimPollAt = steps.length >= constants_1.MAX_STEPS_PER_POLL ? new Date() : null;
    const { emails, waits } = groupByStepType(steps);
    const [emailReadyAt, waitReadyAt] = await Promise.all([
        processEmailSteps({
            automationsApi,
            memberWelcomeEmailService,
            scheduleAutomationEmailAnalyticsJob,
            steps: emails,
            isEmailVerificationRequired,
        }),
        processWaitSteps(automationsApi, waits),
    ]);
    const nextPollAt = (0, date_min_1.dateMin)(nextStepReadyAt, fullClaimPollAt, waitReadyAt, emailReadyAt);
    if (nextPollAt) {
        enqueueAnotherPollAt(nextPollAt);
    }
};
exports.poll = poll;
