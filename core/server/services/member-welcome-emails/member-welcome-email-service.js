"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MemberWelcomeEmailService = void 0;
const errors_1 = __importDefault(require("@tryghost/errors"));
const mailbox_1 = require("@tryghost/parse-email-address/mailbox");
const format_address_for_delivery_1 = require("../../lib/mail/format-address-for-delivery");
const mailgun_recipient_variables_1 = require("../../lib/mailgun/mailgun-recipient-variables");
const mailgun_recipient_message_id_1 = require("../../lib/mailgun/mailgun-recipient-message-id");
const constants_1 = require("./constants");
const filters_1 = require("../../lib/filters");
const MagicLink = require('../../lib/magic-link/magic-link');
const VERIFIED_SENDER_PROPERTIES = ['sender_reply_to'];
const WELCOME_EMAIL_FILTER = filters_1.builder
    .on('automations')
    .in('slug', [constants_1.MEMBER_WELCOME_EMAIL_SLUGS.free, constants_1.MEMBER_WELCOME_EMAIL_SLUGS.paid]);
const SHARED_SENDER_FIELDS = ['sender_name', 'sender_email', 'sender_reply_to'];
const EMAIL_VALIDATION_TYPE_BY_FIELD = {
    sender_email: 'from',
    sender_reply_to: 'replyTo',
};
const trimValue = (value) => value?.trim() || '';
const getSenderDetailsFromDesignSettings = (designSettingsJson) => {
    return {
        senderName: designSettingsJson?.sender_name,
        senderEmail: designSettingsJson?.sender_email,
        senderReplyTo: designSettingsJson?.sender_reply_to,
    };
};
const getSenderDetails = (designSettingsJson) => {
    const designSenderDetails = getSenderDetailsFromDesignSettings(designSettingsJson);
    return {
        senderName: trimValue(designSenderDetails.senderName),
        senderEmail: trimValue(designSenderDetails.senderEmail),
        senderReplyTo: trimValue(designSenderDetails.senderReplyTo),
    };
};
class MemberWelcomeEmailService {
    #logging;
    #config;
    #labs;
    #settingsCache;
    #urlUtils;
    #models;
    #senderPolicy;
    #settingsHelpers;
    #transactionalMailer;
    #bulkMailer;
    #renderer;
    #magicLinkService;
    #memberWelcomeEmails = { free: null, paid: null };
    #defaultNewsletterSenderOptions = null;
    constructor({ logging, config, labs, sentry, settingsCache, urlUtils, models, senderPolicy, settingsHelpers, transactionalMailer, bulkMailer, renderer, verifyEmailTemplate, singleUseTokenProvider, }) {
        this.#logging = logging;
        this.#config = config;
        this.#labs = labs;
        this.#settingsCache = settingsCache;
        this.#urlUtils = urlUtils;
        this.#models = models;
        this.#senderPolicy = senderPolicy;
        this.#settingsHelpers = settingsHelpers;
        this.#transactionalMailer = transactionalMailer;
        this.#bulkMailer = bulkMailer;
        this.#renderer = renderer;
        const getSigninURL = (token) => {
            const adminUrl = urlUtils.urlFor('admin', true);
            const signinURL = new URL(adminUrl);
            signinURL.hash = `/settings/memberemails?verifyEmail=${token}`;
            return signinURL.href;
        };
        this.#magicLinkService = new MagicLink({
            transporter: {
                sendMail() {
                    // noop - overridden in `#sendEmailVerificationMagicLink`
                },
            },
            tokenProvider: singleUseTokenProvider,
            getSigninURL,
            getText(url, type, email) {
                return `
                Hey there,

                Please confirm your email address with this link:

                ${url}

                For your security, the link will expire in 24 hours time.

                ---

                Sent to ${email}
                If you did not make this request, you can simply delete this message. This email address will not be used.
                `;
            },
            getHTML(url, type, email) {
                return verifyEmailTemplate({ url, email });
            },
            getSubject() {
                return 'Verify email address';
            },
            sentry,
        });
    }
    #getSiteSettings() {
        const icon = this.#settingsCache.get('icon');
        return {
            title: this.#settingsCache.get('title') || 'Ghost',
            url: this.#urlUtils.urlFor('home', true),
            accentColor: this.#settingsCache.get('accent_color') || '#15212A',
            iconUrl: icon
                ? this.#urlUtils.urlFor('image', {
                    image: icon,
                }, true)
                : null,
            locale: this.#settingsCache.get('locale') || 'en',
        };
    }
    async #getDefaultNewsletterSenderOptions() {
        const newsletter = await this.#models.Newsletter.getDefaultNewsletter();
        if (!newsletter) {
            return {};
        }
        let senderName = this.#settingsCache.get('title') || '';
        const newsletterSenderName = newsletter.get('sender_name');
        if (newsletterSenderName) {
            senderName = newsletterSenderName;
        }
        let fromAddress = this.#settingsHelpers.getNoReplyAddress();
        const newsletterSenderEmail = newsletter.get('sender_email');
        if (newsletterSenderEmail) {
            fromAddress = newsletterSenderEmail;
        }
        const fromAddresses = this.#senderPolicy.getAddress({
            from: {
                address: fromAddress,
                name: senderName || undefined,
            },
        });
        const from = (0, format_address_for_delivery_1.formatAddressForDelivery)(fromAddresses.from);
        const replyToSetting = newsletter.get('sender_reply_to');
        let replyTo = null;
        if (replyToSetting === 'support') {
            replyTo = this.#settingsHelpers.getMembersSupportAddress();
        }
        else if (replyToSetting === 'newsletter' && !this.#senderPolicy.managedEmailEnabled) {
            replyTo = from;
        }
        else {
            const addresses = this.#senderPolicy.getAddress({
                from: {
                    address: fromAddress,
                    name: senderName || undefined,
                },
                replyTo: replyToSetting === 'newsletter' ? undefined : { address: replyToSetting },
            });
            if (addresses.replyTo) {
                replyTo = (0, format_address_for_delivery_1.formatAddressForDelivery)(addresses.replyTo);
            }
        }
        return {
            from,
            ...(replyTo
                ? {
                    replyTo,
                }
                : {}),
        };
    }
    async #getSenderOptions() {
        if (this.#defaultNewsletterSenderOptions) {
            return this.#defaultNewsletterSenderOptions;
        }
        this.#defaultNewsletterSenderOptions = await this.#getDefaultNewsletterSenderOptions();
        return this.#defaultNewsletterSenderOptions;
    }
    async #getEffectiveSenderOptions(automatedSender = {}) {
        const defaultOptions = await this.#getSenderOptions();
        const defaultFrom = (0, mailbox_1.parseMailbox)(defaultOptions.from || '') || this.#senderPolicy.defaultFromEmail;
        const defaultReplyTo = defaultOptions.replyTo
            ? ((0, mailbox_1.parseMailbox)(defaultOptions.replyTo) ?? undefined)
            : undefined;
        const senderName = trimValue(automatedSender.senderName) || defaultFrom?.name || undefined;
        const senderEmail = trimValue(automatedSender.senderEmail) || defaultFrom.address;
        const senderReplyTo = trimValue(automatedSender.senderReplyTo);
        const addresses = this.#senderPolicy.getAddress({
            from: {
                address: senderEmail,
                ...(senderName ? { name: senderName } : {}),
            },
            replyTo: senderReplyTo ? { address: senderReplyTo } : defaultReplyTo,
        });
        return {
            from: (0, format_address_for_delivery_1.formatAddressForDelivery)(addresses.from),
            ...(addresses.replyTo
                ? {
                    replyTo: (0, format_address_for_delivery_1.formatAddressForDelivery)(addresses.replyTo),
                }
                : {}),
        };
    }
    async #loadWelcomeEmailsCollection() {
        return this.#models.Automation.findAll({
            filter: WELCOME_EMAIL_FILTER,
            withRelated: ['welcomeEmailAutomatedEmail', 'welcomeEmailAutomatedEmail.emailDesignSetting'],
        });
    }
    async #getDefaultEmailDesignSettings() {
        const designSettings = await this.#models.EmailDesignSetting.findOne({
            slug: constants_1.DEFAULT_EMAIL_DESIGN_SETTING_SLUG,
        });
        if (!designSettings?.id) {
            throw new errors_1.default.NotFoundError({
                message: 'Default automated email design setting not found',
            });
        }
        return designSettings;
    }
    #normalizeSharedSenderValue(value) {
        if (typeof value === 'string') {
            const trimmed = value.trim();
            return trimmed === '' ? null : trimmed;
        }
        return value;
    }
    #normalizeSharedSenderAttrs(attrs = {}) {
        const normalized = {};
        for (const field of SHARED_SENDER_FIELDS) {
            if (!Object.hasOwn(attrs, field)) {
                continue;
            }
            normalized[field] = this.#normalizeSharedSenderValue(attrs[field]);
        }
        return normalized;
    }
    #validateSharedSenderField(field, value) {
        const validationType = EMAIL_VALIDATION_TYPE_BY_FIELD[field];
        if (!validationType || !value) {
            return {
                requiresVerification: false,
            };
        }
        const validated = this.#senderPolicy.validate(value, validationType);
        if (!validated.allowed) {
            throw new errors_1.default.ValidationError({
                message: `You cannot set ${field} to ${value}`,
            });
        }
        return {
            requiresVerification: validated.verificationEmailRequired,
        };
    }
    async #prepareSharedSenderUpdate(attrs = {}) {
        const designSettings = await this.#getDefaultEmailDesignSettings();
        const normalizedAttrs = this.#normalizeSharedSenderAttrs(attrs);
        const attrsToPersist = {};
        const emailsToVerify = [];
        for (const [field, value] of Object.entries(normalizedAttrs)) {
            if (trimValue(designSettings.get(field)) === trimValue(value)) {
                continue;
            }
            const { requiresVerification } = this.#validateSharedSenderField(field, value);
            // Verification is only ever required for a nonempty value.
            if (requiresVerification && value) {
                emailsToVerify.push({ property: field, email: value });
                continue;
            }
            attrsToPersist[field] = value;
        }
        return {
            attrsToPersist,
            emailsToVerify,
            designSettings,
        };
    }
    async #sendSharedSenderVerifications(emailsToVerify = []) {
        for (const { property, email } of emailsToVerify) {
            await this.#sendEmailVerificationMagicLink({ property, email });
        }
    }
    async #sendEmailVerificationMagicLink({ email, property }) {
        this.#magicLinkService.transporter = {
            sendMail: (message) => {
                if (process.env.NODE_ENV !== 'production') {
                    this.#logging.warn(message.text);
                }
                return this.#transactionalMailer.send({
                    subject: 'Verify email address',
                    forceTextContent: true,
                    ...message,
                });
            },
        };
        return this.#magicLinkService.sendMagicLink({
            email,
            tokenData: {
                property,
                value: email,
            },
        });
    }
    async loadMemberWelcomeEmails() {
        this.#defaultNewsletterSenderOptions = await this.#getDefaultNewsletterSenderOptions();
        for (const [memberStatus, slug] of Object.entries(constants_1.MEMBER_WELCOME_EMAIL_SLUGS)) {
            const row = await this.#models.Automation.findOne({ slug }, {
                withRelated: [
                    'welcomeEmailAutomatedEmail',
                    'welcomeEmailAutomatedEmail.emailDesignSetting',
                ],
            });
            if (!row) {
                this.#memberWelcomeEmails[memberStatus] = null;
                continue;
            }
            const email = row.related('welcomeEmailAutomatedEmail');
            const lexical = email?.get('lexical');
            if (!email || !lexical) {
                this.#memberWelcomeEmails[memberStatus] = null;
                continue;
            }
            const designSettings = email.related('emailDesignSetting');
            this.#memberWelcomeEmails[memberStatus] = {
                lexical,
                subject: email.get('subject'),
                status: row.get('status'),
                designSettings: designSettings?.id ? designSettings.toJSON() : null,
            };
        }
    }
    async #sendWelcomeEmail({ member, email, }) {
        if (!member.email) {
            throw new errors_1.default.IncorrectUsageError({
                message: constants_1.MESSAGES.MISSING_RECIPIENT_EMAIL,
            });
        }
        const name = member?.name ? `${member.name} at ` : '';
        this.#logging.info({
            system: {
                event: 'member_welcome_email.sending',
            },
        }, `${constants_1.MEMBER_WELCOME_EMAIL_LOG_KEY} Sending welcome email to ${name}${member.email}`);
        const rendered = await this.#renderer.render({
            lexical: email.lexical,
            subject: email.subject,
            designSettings: email.designSettings,
            siteSettings: this.#getSiteSettings(),
        });
        const { html, text, subject } = this.#renderer.personalize(rendered, {
            member: {
                name: member.name,
                email: member.email,
                uuid: member.uuid,
            },
        });
        const senderOptions = await this.#getEffectiveSenderOptions(getSenderDetails(email.designSettings));
        return await this.#sendTransactionalEmail({
            to: member.email,
            subject,
            html,
            text,
            tags: [constants_1.MEMBER_WELCOME_EMAIL_TAG],
            ...senderOptions,
        });
    }
    async #sendTransactionalEmail({ to, subject, html, text, from, replyTo, tags, }) {
        return await this.#transactionalMailer.send({
            to,
            subject,
            html,
            text,
            forceTextContent: true,
            tags,
            from,
            replyTo,
        });
    }
    async send({ member, memberStatus, }) {
        const email = this.#memberWelcomeEmails[memberStatus];
        if (!email) {
            throw new errors_1.default.IncorrectUsageError({
                message: constants_1.MESSAGES.NO_MEMBER_WELCOME_EMAIL,
            });
        }
        if (email.status !== 'active') {
            throw new errors_1.default.IncorrectUsageError({
                message: constants_1.MESSAGES.memberWelcomeEmailInactive(memberStatus),
            });
        }
        await this.#sendWelcomeEmail({ member, email });
    }
    /** The most recipients `sendAutomationEmailBatch` takes in one call */
    getBatchSize() {
        return this.#bulkMailer.getBatchSize();
    }
    // TODO(NY-1319) This isn't the right place for automation email sends. We
    // should do a refactor to get this out of here.
    /**
     * Sends one automation email to a batch of recipients in one Mailgun call. The email is
     * rendered once; each recipient's values go out as Mailgun recipient variables, and each
     * recipient gets its own Message-Id, built from its step so a retry reuses it. Throws if the
     * send request fails. A timeout does not rule out Mailgun having accepted the batch.
     *
     * `recipients` holds at most `getBatchSize()`, with no address twice. Resolves to each step's
     * result by step ID; a step has a Mailgun Message-Id only when Mailgun sent it.
     */
    async sendAutomationEmailBatch({ email, automationActionRevisionId, trackOpens, trackClicks, recipients, }) {
        const stepIdByAddress = new Map();
        const lowercaseAddresses = new Set();
        for (const { stepId, member } of recipients) {
            if (!member.email) {
                throw new errors_1.default.IncorrectUsageError({
                    message: constants_1.MESSAGES.MISSING_RECIPIENT_EMAIL,
                });
            }
            // Mailgun keys recipient variables by address, so one address can't be two recipients.
            const lowercaseAddress = member.email.toLowerCase();
            if (lowercaseAddresses.has(lowercaseAddress)) {
                throw new errors_1.default.IncorrectUsageError({
                    message: 'An automation email batch cannot include an address twice',
                });
            }
            lowercaseAddresses.add(lowercaseAddress);
            stepIdByAddress.set(member.email, stepId);
        }
        this.#logging.info({
            system: {
                event: 'member_welcome_email.automation_sending',
            },
        }, `${constants_1.MEMBER_WELCOME_EMAIL_LOG_KEY} Sending automation email to ${recipients.length} recipient(s)`);
        const designSettings = email.designSettingId
            ? await this.#models.EmailDesignSetting.findOne({ id: email.designSettingId })
            : null;
        const designSettingsJson = designSettings?.id ? designSettings.toJSON() : null;
        // Real automation sends carry an unsubscribe link to the "Updates & Announcements"
        // preference. The visible footer link and the one-click List-Unsubscribe header both point
        // at the same /unsubscribe/?...&updatesAndAnnouncements=1 URL (handled by the unsubscribe
        // controller), just like newsletters. Preview/test sends render separately and never reach
        // this path.
        const getUnsubscribeUrl = this.#labs.isSet('automations')
            ? (memberUuid) => this.#settingsHelpers.createUnsubscribeUrl(memberUuid, {
                updatesAndAnnouncements: true,
            })
            : undefined;
        const rendered = await this.#renderer.render({
            lexical: email.lexical,
            subject: email.subject,
            designSettings: designSettingsJson,
            siteSettings: this.#getSiteSettings(),
            getUnsubscribeUrl,
            trackClicks,
            automationActionRevisionId,
        });
        const senderOptions = await this.#getEffectiveSenderOptions(getSenderDetails(designSettingsJson));
        const tags = [constants_1.AUTOMATION_EMAIL_TAG];
        const mailgunTagFromConfig = this.#config.get('bulkEmail:mailgun:tag');
        if (typeof mailgunTagFromConfig === 'string' && mailgunTagFromConfig.length > 0) {
            tags.push(mailgunTagFromConfig);
        }
        const { replacementDefinitions } = rendered;
        const htmlEscapedIds = (0, mailgun_recipient_variables_1.getHtmlEscapedIds)(replacementDefinitions);
        const recipientData = {};
        for (const { stepId, member } of recipients) {
            const recipient = { member, automationRunStepId: stepId };
            recipientData[member.email] = (0, mailgun_recipient_variables_1.createRecipientVariables)(replacementDefinitions.map((definition) => ({
                id: definition.id,
                value: definition.getValue(recipient),
            })), htmlEscapedIds);
        }
        // Save the Message-Id we put in the request so the poller can track each recipient.
        // If Mailgun isn't configured, the client skips the request and never calls the builder.
        const messageIdByAddress = new Map();
        await this.#bulkMailer.send({
            subject: (0, mailgun_recipient_variables_1.replaceTokensWithRecipientVariables)(rendered.subject, replacementDefinitions, 'subject'),
            html: (0, mailgun_recipient_variables_1.replaceTokensWithRecipientVariables)(rendered.html, replacementDefinitions, 'html'),
            plaintext: (0, mailgun_recipient_variables_1.replaceTokensWithRecipientVariables)(rendered.text, replacementDefinitions, 'plaintext'),
            ...senderOptions,
            tags,
            track_opens: trackOpens,
            buildRecipientMessageId: ({ recipientEmail, domain, }) => {
                const messageId = (0, mailgun_recipient_message_id_1.buildRecipientMessageId)({
                    emailId: stepIdByAddress.get(recipientEmail),
                    recipientEmail,
                    domain,
                });
                messageIdByAddress.set(recipientEmail, messageId);
                return messageId;
            },
        }, recipientData, []);
        return new Map(recipients.map(({ stepId, member }) => {
            const mailgunMessageId = messageIdByAddress.get(member.email);
            return [stepId, mailgunMessageId ? { mailgunMessageId } : {}];
        }));
    }
    async isMemberWelcomeEmailActive(memberStatus = 'free') {
        const slug = constants_1.MEMBER_WELCOME_EMAIL_SLUGS[memberStatus];
        if (!slug) {
            return false;
        }
        const row = await this.#models.Automation.findOne({ slug }, { withRelated: ['welcomeEmailAutomatedEmail'] });
        if (!row) {
            return false;
        }
        const email = row.related('welcomeEmailAutomatedEmail');
        return Boolean(email && email.get('lexical') && row.get('status') === 'active');
    }
    // `subject` and `lexical` come from the request body unvalidated, so they are checked here.
    async #renderAutomationEmailPreview({ automationId, subject, lexical, memberEmail = 'jamie@example.com', requireWelcomeEmail = false, }) {
        const automation = await this.#models.Automation.findOne({ id: automationId }, {
            withRelated: [
                'welcomeEmailAutomatedEmail',
                'welcomeEmailAutomatedEmail.emailDesignSetting',
            ],
        });
        const automatedEmail = automation?.related('welcomeEmailAutomatedEmail');
        if (!automation || (requireWelcomeEmail && !automatedEmail?.id)) {
            throw new errors_1.default.NotFoundError({
                message: constants_1.MESSAGES.NO_MEMBER_WELCOME_EMAIL,
            });
        }
        if (typeof lexical !== 'string' || !lexical.trim()) {
            throw new errors_1.default.ValidationError({
                message: constants_1.MESSAGES.MISSING_EMAIL_CONTENT,
            });
        }
        if (typeof subject !== 'string' || !subject.trim()) {
            throw new errors_1.default.ValidationError({
                message: constants_1.MESSAGES.MISSING_EMAIL_SUBJECT,
            });
        }
        const testMember = {
            name: 'Jamie Larson',
            email: memberEmail,
            uuid: '00000000-0000-4000-8000-000000000000',
        };
        const designSettings = requireWelcomeEmail
            ? automatedEmail?.related('emailDesignSetting')
            : await this.#getDefaultEmailDesignSettings();
        const designSettingsJson = designSettings?.id ? designSettings.toJSON() : null;
        const rendered = await this.#renderer.render({
            lexical,
            subject,
            designSettings: designSettingsJson,
            siteSettings: this.#getSiteSettings(),
        });
        const { html, text, subject: renderedSubject, } = this.#renderer.personalize(rendered, {
            member: testMember,
        });
        return {
            html,
            text,
            subject: renderedSubject,
            designSettings,
        };
    }
    async previewEmail({ subject, lexical, automatedEmailId, }) {
        const { html, text, subject: renderedSubject, } = await this.#renderAutomationEmailPreview({
            automationId: automatedEmailId,
            requireWelcomeEmail: true,
            subject,
            lexical,
        });
        return {
            html,
            plaintext: text,
            subject: renderedSubject,
        };
    }
    async previewAutomationEmail({ subject, lexical, automationId, }) {
        const { html, text, subject: renderedSubject, } = await this.#renderAutomationEmailPreview({
            automationId,
            subject,
            lexical,
        });
        return {
            html,
            plaintext: text,
            subject: renderedSubject,
        };
    }
    async sendTestEmail({ email, subject, lexical, automatedEmailId, }) {
        await this.#sendTestAutomationEmail({
            email,
            subject,
            lexical,
            automationId: automatedEmailId,
            requireWelcomeEmail: true,
        });
    }
    async sendTestAutomationEmail({ email, subject, lexical, automationId, }) {
        await this.#sendTestAutomationEmail({
            email,
            subject,
            lexical,
            automationId,
        });
    }
    async #sendTestAutomationEmail({ email, subject, lexical, automationId, requireWelcomeEmail = false, }) {
        const { html, text, subject: renderedSubject, designSettings, } = await this.#renderAutomationEmailPreview({
            automationId,
            requireWelcomeEmail,
            subject,
            lexical,
            memberEmail: email,
        });
        // Test sends should always reflect latest newsletter fallback values.
        this.#defaultNewsletterSenderOptions = await this.#getDefaultNewsletterSenderOptions();
        const designSettingsJson = designSettings?.id ? designSettings.toJSON() : null;
        const senderOptions = await this.#getEffectiveSenderOptions(getSenderDetails(designSettingsJson));
        await this.#sendTransactionalEmail({
            to: email,
            subject: `[Test] ${renderedSubject}`,
            html,
            text,
            ...senderOptions,
        });
    }
    async editSharedSenderOptions(attrs = {}) {
        const { attrsToPersist, emailsToVerify, designSettings } = await this.#prepareSharedSenderUpdate(attrs);
        if (Object.keys(attrsToPersist).length > 0) {
            await this.#models.EmailDesignSetting.edit(attrsToPersist, { id: designSettings.id });
        }
        await this.#sendSharedSenderVerifications(emailsToVerify);
        const response = await this.#loadWelcomeEmailsCollection();
        if (emailsToVerify.length > 0) {
            return {
                data: response.models,
                meta: {
                    ...response.meta,
                    sent_email_verification: emailsToVerify.map(({ property }) => property),
                },
            };
        }
        return {
            data: response.models,
            meta: response.meta,
        };
    }
    async verifySenderPropertyUpdate(token) {
        const data = await this.#magicLinkService.getDataFromToken(token);
        const { property, value } = data;
        if (!VERIFIED_SENDER_PROPERTIES.includes(property)) {
            throw new errors_1.default.IncorrectUsageError({
                message: 'Not allowed to update this sender setting via token',
            });
        }
        const normalizedValue = this.#normalizeSharedSenderValue(value);
        const attrs = {
            [property]: normalizedValue,
        };
        const designSettings = await this.#getDefaultEmailDesignSettings();
        await this.#models.EmailDesignSetting.edit(attrs, { id: designSettings.id });
        const response = await this.#loadWelcomeEmailsCollection();
        return {
            data: response.models,
            meta: {
                ...response.meta,
                email_verified: property,
            },
        };
    }
}
exports.MemberWelcomeEmailService = MemberWelcomeEmailService;
