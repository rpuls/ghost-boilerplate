"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAutomationsApi2 = void 0;
const errors_1 = __importDefault(require("@tryghost/errors"));
const logging_1 = __importDefault(require("@tryghost/logging"));
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const collections_1 = require("#support/collections");
const constants_1 = require("./constants");
const start_automations_poll_event_1 = require("./events/start-automations-poll-event");
const get_ready_at_for_action_1 = require("./util/get-ready-at-for-action");
const hashEnrollment = (enrollment) => `${enrollment.automation_id}-${enrollment.member_id}`;
/**
 * A collection of various automations operations.
 *
 * Logic should primarily live here, not in repositories.
 *
 * NOTE: `createAutomationsApi2` will soon replace the existing automations API. See NY-1704.
 */
const createAutomationsApi2 = ({ domainEvents, fakeWaitHoursMultiplier, labs, repository, }) => {
    const requestPoll = () => {
        domainEvents.dispatch(start_automations_poll_event_1.StartAutomationsPollEvent.create());
    };
    const rescheduleStep = async (step, readyAt, attempts) => await repository.withTransaction(async (trx) => {
        const active = await repository.isAutomationActiveForRunStep(trx, step.id);
        const now = new Date();
        const updated = await repository.updateLockedRunStep(trx, step, active
            ? {
                status: 'pending',
                started_at: null,
                finished_at: null,
                ready_at: readyAt,
                updated_at: now,
                step_attempts: attempts,
            }
            : { status: 'automation disabled', finished_at: now, updated_at: now });
        return active && updated;
    });
    return {
        deferStep: async (step, readyAt) => {
            await rescheduleStep(step, readyAt, step.step_attempts - 1);
        },
        getMemberEnrollments: (memberId) => repository.withConnection(async (connection) => await repository.getMemberEnrollments(connection, memberId)),
        getNumberOfAutomations: () => repository.withConnection(async (connection) => await repository.getNumberOfAutomations(connection)),
        hasActiveLabelAddedTrigger: (labelId) => repository.withConnection(async (connection) => repository.hasActiveLabelAddedTrigger(connection, labelId)),
        markStepTerminal: async (step, status) => {
            const now = new Date();
            return await repository.withConnection((connection) => repository.updateLockedRunStep(connection, step, {
                status,
                finished_at: now,
                updated_at: now,
            }));
        },
        notify: async (event) => {
            const { eventName } = event;
            if (!labs.isSet('automations')) {
                return;
            }
            let priority = constants_1.AUTOMATION_RUN_STEP_PRIORITY_HIGH;
            let memberIds;
            let findFirstActionOptions;
            switch (eventName) {
                case 'membership_started': {
                    const { source, memberId, memberStatus, memberTierIds, previousMemberStatus } = event;
                    if (source !== 'member' ||
                        memberStatus === 'comped' ||
                        (memberStatus === 'paid' && previousMemberStatus === 'gift')) {
                        return;
                    }
                    memberIds = [memberId];
                    findFirstActionOptions = {
                        eventName,
                        memberStatus: memberStatus === 'gift' ? 'paid' : memberStatus,
                        memberTierIds,
                    };
                    break;
                }
                case 'paid_subscription_changed': {
                    const { source, memberId, memberStatus, memberTierIds, previousMemberStatus } = event;
                    if (source !== 'member') {
                        return;
                    }
                    if (memberStatus === 'comped') {
                        return;
                    }
                    const hadPaidAccess = previousMemberStatus === 'paid' || previousMemberStatus === 'gift';
                    if (!hadPaidAccess) {
                        return;
                    }
                    const lostTierAccess = event.previousMemberTierIds.some((id) => !memberTierIds.includes(id));
                    if (!lostTierAccess) {
                        return;
                    }
                    memberIds = [memberId];
                    findFirstActionOptions = {
                        eventName,
                        memberStatus: memberStatus === 'gift' ? 'paid' : memberStatus,
                        memberTierIds,
                        previousMemberTierIds: event.previousMemberTierIds,
                    };
                    break;
                }
                case 'label_added':
                    if (!labs.isSet('automationsLeadMagnets')) {
                        return;
                    }
                    if (event.isBulk) {
                        priority = constants_1.AUTOMATION_RUN_STEP_PRIORITY_LOW;
                    }
                    ({ memberIds } = event);
                    findFirstActionOptions = { eventName, labelId: event.labelId };
                    break;
                default: {
                    const _exhaustive = eventName;
                    throw new errors_1.default.IncorrectUsageError({
                        message: `Unexpected automation event: ${_exhaustive}`,
                    });
                }
            }
            if (memberIds.length === 0) {
                return;
            }
            const didEnroll = await repository.withTransaction(async (trx) => {
                const members = await repository.fetchAndLockMembers(trx, memberIds);
                const firstActions = await repository.findFirstActionRevisions(trx, findFirstActionOptions);
                const priorEnrollments = await repository.findAutomationMemberEnrollments(trx, firstActions.map((action) => action.automation_id), members.map((member) => member.id));
                const hashedEnrollments = new Set(priorEnrollments.map(hashEnrollment));
                const runsToInsert = [];
                const stepsToInsert = [];
                let skippedCount = 0;
                for (const member of members) {
                    for (const firstAction of firstActions) {
                        const memberId = member.id;
                        const memberEmail = member.email;
                        const automationId = firstAction.automation_id;
                        if (hashedEnrollments.has(hashEnrollment({ automation_id: automationId, member_id: memberId }))) {
                            skippedCount += 1;
                            continue;
                        }
                        const now = new Date();
                        const readyAt = (0, get_ready_at_for_action_1.getReadyAtForAction)(firstAction, now, fakeWaitHoursMultiplier);
                        const run = {
                            id: (0, bson_objectid_1.default)().toHexString(),
                            created_at: now,
                            updated_at: now,
                            automation_id: automationId,
                            member_id: memberId,
                            member_email: memberEmail,
                        };
                        runsToInsert.push(run);
                        const step = {
                            id: (0, bson_objectid_1.default)().toHexString(),
                            automation_run_id: run.id,
                            automation_action_revision_id: firstAction.automation_action_revision_id,
                            created_at: now,
                            updated_at: now,
                            ready_at: readyAt,
                            priority,
                        };
                        stepsToInsert.push(step);
                    }
                }
                await repository.insertRuns(trx, runsToInsert);
                await repository.insertRunSteps(trx, stepsToInsert);
                if (skippedCount > 0) {
                    logging_1.default.info(`Skipping ${skippedCount} automation enrollments because the members have already run those automations`);
                }
                return runsToInsert.length > 0;
            });
            if (didEnroll) {
                requestPoll();
            }
        },
        recordEmailSent: async ({ automationActionRevisionId, automationRunStepId, mailgunMessageId, memberEmail, memberId, memberName, memberUuid, trackClicks, trackOpens, }) => {
            const now = new Date();
            const recipient = {
                id: (0, bson_objectid_1.default)().toHexString(),
                created_at: now,
                updated_at: now,
                member_id: memberId,
                member_uuid: memberUuid,
                member_email: memberEmail,
                member_name: memberName,
                automation_action_revision_id: automationActionRevisionId,
                automation_run_step_id: automationRunStepId,
                ...(mailgunMessageId ? { mailgun_message_id: mailgunMessageId } : {}),
                track_clicks: trackClicks,
                track_opens: trackOpens,
            };
            await repository.withTransaction(async (trx) => {
                // Lock the revision (via this update) before the recipient insert,
                // whose foreign key would otherwise take a shared lock on it first.
                // Click and open tracking also lock revisions before recipients, so
                // a consistent order avoids deadlocks between them.
                await repository.incrementEmailSentCount(trx, automationActionRevisionId);
                await repository.insertEmailRecipient(trx, recipient);
            });
        },
        requestPoll,
        retryStep: (step, retryAt) => rescheduleStep(step, retryAt),
        trackEmailClicked: async ({ automationActionRevisionId, automationRunStepId, memberId, clickedAt, }, { connection }) => {
            await repository.lockActionRevisions(connection, [automationActionRevisionId]);
            const recipient = await repository.findEmailRecipientForClick(connection, {
                automationActionRevisionId,
                automationRunStepId,
                memberId,
            });
            if (!recipient || recipient.clicked_at !== null) {
                return;
            }
            const updated = await repository.setEmailRecipientClickedAt(connection, recipient.id, clickedAt);
            if (!updated) {
                return;
            }
            await repository.incrementEmailClickedCount(connection, automationActionRevisionId);
        },
        trackEmailDeliveredAndOpened: async (eventsByAutomatedEmailRecipientId) => {
            if (eventsByAutomatedEmailRecipientId.size === 0) {
                return;
            }
            const revisionIds = new Set();
            const recipientIds = [];
            for (const [id, { openedAt, automationActionRevisionId },] of eventsByAutomatedEmailRecipientId) {
                if (openedAt) {
                    revisionIds.add(automationActionRevisionId);
                    recipientIds.push(id);
                }
            }
            await repository.withTransaction(async (trx) => {
                await repository.lockActionRevisions(trx, revisionIds);
                const notYetOpened = await repository.lockNotYetOpenedEmailRecipients(trx, recipientIds);
                const newOpensPerRevision = new collections_1.AutoFillingMap(() => 0);
                for (const [id, { deliveredAt, openedAt, automationActionRevisionId },] of eventsByAutomatedEmailRecipientId) {
                    await repository.setEmailRecipientDeliveredAndOpenedAt(trx, id, {
                        deliveredAt,
                        openedAt,
                    });
                    if (openedAt && notYetOpened.has(id)) {
                        newOpensPerRevision.set(automationActionRevisionId, newOpensPerRevision.get(automationActionRevisionId) + 1);
                    }
                }
                for (const id of revisionIds) {
                    const opens = newOpensPerRevision.get(id);
                    if (!opens) {
                        continue;
                    }
                    await repository.incrementEmailOpenedCount(trx, id, opens);
                }
            });
        },
    };
};
exports.createAutomationsApi2 = createAutomationsApi2;
