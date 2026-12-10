"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateSetupDetailsSchema = exports.setupDetailsSchema = void 0;
exports.checkIsSetup = checkIsSetup;
exports.assertSetupCompleted = assertSetupCompleted;
exports.setupUser = setupUser;
exports.doSettings = doSettings;
exports.doFixtures = doFixtures;
exports.sendWelcomeEmail = sendWelcomeEmail;
exports.installTheme = installTheme;
exports.doProductAndNewsletter = doTiersAndNewsletter;
const errors_1 = __importDefault(require("@tryghost/errors"));
const tpl_1 = __importDefault(require("@tryghost/tpl"));
const logging_1 = __importDefault(require("@tryghost/logging"));
const moment_1 = __importDefault(require("moment"));
const validator_1 = __importDefault(require("@tryghost/validator"));
const zod_1 = require("zod");
const config_1 = __importDefault(require("../../shared/config"));
const principal_1 = require("./principal");
const models = require('../models');
const mail = require('../lib/mail');
// The settings these become are checked with validator's isLength, which counts an emoji as one
const maxLength = (max) => (value) => validator_1.default.isLength(value, { max });
// Limits match the settings, so an oversized value fails before the owner is created
const blogTitleSchema = zod_1.z.string().trim().min(1).refine(maxLength(150));
/** The setup form */
exports.setupDetailsSchema = zod_1.z.object({
    name: zod_1.z.string(),
    email: zod_1.z.string(),
    password: zod_1.z.string(),
    blogTitle: blogTitleSchema,
    theme: zod_1.z.string().nullish(),
    accentColor: zod_1.z.string().nullish(),
    description: zod_1.z.string().trim().refine(maxLength(200)).nullish(),
});
// Updating the owner has never needed a title
exports.updateSetupDetailsSchema = exports.setupDetailsSchema
    .pick({ name: true, email: true, password: true })
    .extend({ blogTitle: blogTitleSchema.nullish() });
const messages = {
    setupAlreadyCompleted: 'Setup has already been completed.',
    setupMustBeCompleted: 'Setup must be completed before making this request.',
    setupUnableToRun: 'Database missing fixture data. Please reset database and try again.',
    sampleBlogDescription: 'Thoughts, stories and ideas.',
    yourNewGhostBlog: 'Your New Ghost Site',
    unableToSendWelcomeEmail: 'Unable to send welcome email, your site will continue to function.',
    failedThemeInstall: "Theme {themeName} didn't install because of the error: {error}",
    failedSamplePostUpdate: "Sample post {slug} wasn't updated during setup.",
};
const postSetupFixtures = {
    'coming-soon': '{"version":"0.3.1","atoms":[],"cards":[],"markups":[["a",["href","#/portal/"]]],"sections":[[1,"p",[[0,[],0,"This is {{site.title}}, a brand new site by {{author.name}} that\'s just getting started. Things will be up and running here shortly, but you can "],[0,[0],1,"subscribe"],[0,[],0," in the meantime if you\'d like to stay up to date and receive emails when new content is published!"]]]],"ghostVersion":"4.0"}',
    about: '{"version":"0.3.1","atoms":[],"cards":[["hr",{}]],"markups":[["a",["href","https://ghost.org"]]],"sections":[[1,"p",[[0,[],0,"{{site.title}} is an independent publication launched in {{date}} by {{author.name}}. If you subscribe today, you\'ll get full access to the website as well as email newsletters about new content when it\'s available. Your subscription makes this site possible, and allows {{site.title}} to continue to exist. Thank you!"]]],[1,"h3",[[0,[],0,"Access all areas"]]],[1,"p",[[0,[],0,"By signing up, you\'ll get access to the full archive of everything that\'s been published before and everything that\'s still to come. Your very own private library."]]],[1,"h3",[[0,[],0,"Fresh content, delivered"]]],[1,"p",[[0,[],0,"Stay up to date with new content sent straight to your inbox! No more worrying about whether you missed something because of a pesky algorithm or news feed."]]],[1,"h3",[[0,[],0,"Meet people like you"]]],[1,"p",[[0,[],0,"Join a community of other subscribers who share the same interests."]]],[10,0],[1,"h3",[[0,[],0,"Start your own thing"]]],[1,"p",[[0,[],0,"Enjoying the experience? Get started for free and set up your very own subscription business using "],[0,[0],1,"Ghost"],[0,[],0,", the same platform that powers this website."]]]],"ghostVersion":"4.0"}',
};
/** Returns setup status */
async function checkIsSetup() {
    return models.User.isSetup();
}
/**
 * Allows an assertion to be made about setup status.
 *
 * @param status True: setup must be complete. False: setup must not be complete.
 * @returns a "task ready" function
 */
function assertSetupCompleted(status) {
    return async function checkPermission(__) {
        const isSetup = await checkIsSetup();
        if (isSetup === status) {
            return __;
        }
        const completed = (0, tpl_1.default)(messages.setupAlreadyCompleted);
        const notCompleted = (0, tpl_1.default)(messages.setupMustBeCompleted);
        function throwReason(reason) {
            throw new errors_1.default.NoPermissionError({ message: reason });
        }
        if (isSetup) {
            throwReason(completed);
        }
        else {
            throwReason(notCompleted);
        }
    };
}
async function setupUser(userData) {
    const context = { context: { internal: true } };
    // Looking up by role loads the roles too
    const owner = await models.User.findOne({ role: 'Owner', status: 'all' });
    if (!owner) {
        throw new errors_1.default.InternalServerError({
            message: (0, tpl_1.default)(messages.setupUnableToRun),
        });
    }
    const user = await models.User.setup(userData, Object.assign({ id: owner.id }, context));
    // The edited user is the response, so its roles come from the lookup rather than a load onto it
    const principal = {
        kind: 'user',
        method: 'setup',
        user: (0, principal_1.userView)({ id: user.id, get: (key) => user.get(key), relations: owner.relations }),
    };
    return {
        user,
        userData,
        principal,
    };
}
/** The context for setup's API calls, acting as the Owner it just set up */
function asOwner(principal) {
    return { context: { user: principal.user.id, principal } };
}
async function doSettings(data, settingsAPI) {
    const user = data.user;
    const blogTitle = data.userData.blogTitle;
    const description = data.userData.description;
    if (!blogTitle) {
        return user;
    }
    const userSettings = [
        { key: 'title', value: blogTitle },
        { key: 'description', value: description || (0, tpl_1.default)(messages.sampleBlogDescription) },
    ];
    if (data.userData.accentColor) {
        userSettings.push({
            key: 'accent_color',
            value: data.userData.accentColor,
        });
    }
    await settingsAPI.edit({ settings: userSettings }, asOwner(data.principal));
    return user;
}
// Update names for default product and newsletter to site title.
async function doTiersAndNewsletter(data, api) {
    const { tiers: tiersAPI, newsletters: newslettersAPI } = api;
    const context = asOwner(data.principal);
    const blogTitle = data.userData.blogTitle;
    try {
        const tierPage = await tiersAPI.browse({ limit: 'all' });
        const newsletterPage = await newslettersAPI.browse({ limit: 'all' });
        const defaultTier = tierPage.tiers.find((p) => p.slug === 'default-product');
        const defaultNewsletter = newsletterPage.newsletters.find((p) => p.slug === 'default-newsletter');
        if (defaultTier) {
            await tiersAPI.edit({
                tiers: [
                    {
                        name: blogTitle,
                    },
                ],
            }, { context: context.context, id: defaultTier.id });
        }
        if (defaultNewsletter) {
            await newslettersAPI.edit({
                newsletters: [
                    {
                        name: blogTitle,
                    },
                ],
            }, { context: context.context, id: defaultNewsletter.id });
        }
    }
    catch (e) {
        return data;
    }
    return data;
}
async function doFixtures(data) {
    const date = (0, moment_1.default)().format('MMMM YYYY');
    const values = {
        'site.title': data.userData.blogTitle,
        'author.name': data.userData.name,
        date,
    };
    for (const [slug, fixture] of Object.entries(postSetupFixtures)) {
        // One pass over the fixture, so values can't introduce tokens; escaped to stay valid JSON
        const mobiledoc = fixture.replace(/{{(site\.title|author\.name|date)}}/g, (__, token) => JSON.stringify(values[token]).slice(1, -1));
        // A sample post that keeps its placeholders shouldn't fail setup
        try {
            const post = await models.Post.findOne({ slug });
            if (post) {
                await models.Post.edit({ mobiledoc }, { id: post.id });
            }
        }
        catch (error) {
            logging_1.default.warn(new errors_1.default.InternalServerError({
                err: error instanceof Error ? error : String(error),
                message: (0, tpl_1.default)(messages.failedSamplePostUpdate, { slug }),
            }));
        }
    }
    return data;
}
function sendWelcomeEmail(email, mailAPI) {
    if (config_1.default.get('sendWelcomeEmail')) {
        const data = {
            ownerEmail: email,
        };
        return mail.utils
            .generateContent({ data, template: 'welcome' })
            .then(async (content) => {
            const message = {
                to: email,
                subject: (0, tpl_1.default)(messages.yourNewGhostBlog),
                html: content.html,
                text: content.text,
            };
            const payload = {
                mail: [
                    {
                        message,
                        options: {},
                    },
                ],
            };
            await mailAPI
                .send(payload, { context: { internal: true } })
                .catch((err) => {
                err.context = (0, tpl_1.default)(messages.unableToSendWelcomeEmail);
                logging_1.default.error(err);
            });
        });
    }
    return Promise.resolve();
}
async function installTheme(data, api) {
    const { theme: themeName } = data.userData;
    if (!themeName) {
        return data;
    }
    if (themeName.toLowerCase() === 'tryghost/source') {
        logging_1.default.warn('Skipping theme install as Source is the default theme.');
        return data;
    }
    // Use the api instead of the services as the api performs extra logic
    try {
        const installResults = await api.themes.install({
            source: 'github',
            ref: themeName,
            context: { internal: true },
        });
        const theme = installResults.themes[0];
        await api.themes.activate({
            name: theme.name,
            context: { internal: true },
        });
    }
    catch (error) {
        //Fallback to Casper/Source by doing nothing as the theme setting update is the last step
        logging_1.default.warn((0, tpl_1.default)(messages.failedThemeInstall, { themeName, error: error.message }));
    }
    return data;
}
