"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RECIPIENT_MESSAGE_ID_VARIABLE = void 0;
exports.buildRecipientMessageId = buildRecipientMessageId;
exports.isTemplatedRecipientMessageId = isTemplatedRecipientMessageId;
exports.setRecipientMessageIds = setRecipientMessageIds;
/**
 * Per-recipient Message-Id values for Mailgun batch sends. Mailgun mints one Message-Id per
 * API call, so without these every recipient shares it and readers' replies thread together.
 * Not to be confused with `./mailgun-message-id`, which normalizes the id Mailgun returns.
 */
const node_crypto_1 = __importDefault(require("node:crypto"));
const errors_1 = __importDefault(require("@tryghost/errors"));
exports.RECIPIENT_MESSAGE_ID_VARIABLE = 'message_id';
/**
 * Deterministic per (email, recipient) so a resubmitted batch reuses the same ids; the address
 * is hashed rather than exposed. Test emails have no email id and get a random prefix instead.
 * No angle brackets: the header template adds them.
 */
function buildRecipientMessageId({ emailId, recipientEmail, domain, }) {
    const prefix = emailId || node_crypto_1.default.randomUUID();
    const digest = node_crypto_1.default
        .createHash('sha256')
        .update(`${prefix}:${recipientEmail}`)
        .digest('hex')
        .slice(0, 32);
    return `${prefix}.${digest}@${domain}`;
}
/**
 * Mailgun returns the Message-Id it was given, so when the header is a per-recipient template it
 * comes back unsubstituted and identifies nothing.
 */
function isTemplatedRecipientMessageId(messageId) {
    return (typeof messageId === 'string' &&
        messageId.includes(`%recipient.${exports.RECIPIENT_MESSAGE_ID_VARIABLE}%`));
}
/**
 * Returns a new recipient-variables map with a `message_id` per recipient, built by `buildId`; the
 * input is not mutated. Each sender decides how its ids are built, such as from the newsletter
 * email id or the automation run step. Throws when an id is empty, which would leave the header
 * empty, or holds angle brackets or whitespace, which would break the `<%recipient.message_id%>`
 * header template.
 */
function setRecipientMessageIds(recipientData, buildId) {
    const result = {};
    for (const [recipientEmail, variables] of Object.entries(recipientData)) {
        const messageId = buildId(recipientEmail);
        if (typeof messageId !== 'string' || messageId === '') {
            throw new errors_1.default.IncorrectUsageError({
                message: 'Every recipient needs a Message-Id',
            });
        }
        if (/[<>\s]/.test(messageId)) {
            throw new errors_1.default.IncorrectUsageError({
                message: 'Recipient Message-Ids must not contain angle brackets or whitespace',
            });
        }
        result[recipientEmail] = { ...variables, [exports.RECIPIENT_MESSAGE_ID_VARIABLE]: messageId };
    }
    return result;
}
