"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppInstallationsService = void 0;
const errors_1 = __importDefault(require("@tryghost/errors"));
const changes_1 = require("./changes");
const app_installations_repository_1 = require("./app-installations-repository");
const ensure_transaction_1 = require("../../lib/ensure-transaction");
const decide_on_manifest_1 = require("./decide-on-manifest");
const history_1 = require("./history");
const session_tokens_1 = require("./session-tokens");
function notFound() {
    return new errors_1.default.NotFoundError({ message: 'App installation not found.' });
}
/** The installation doesn't exist or has been uninstalled. */
function notInstalled() {
    return new errors_1.default.NotFoundError({
        message: 'This app is not installed.',
        code: 'APP_NOT_INSTALLED',
    });
}
/** The installation has been uninstalled, so there's nothing to approve. */
function uninstalled() {
    return new errors_1.default.ConflictError({
        message: 'This app has been uninstalled.',
        code: 'APP_INSTALLATION_UNINSTALLED',
    });
}
/**
 * The app's manifest URL doesn't serve a usable manifest for this app, or one that passes
 * the identity check. The session fails with the failure's own code, which Admin reads to
 * tell an app that's down or broken from one Ghost couldn't confirm. Nothing is written, so
 * the app opens again once the URL serves one.
 */
function unavailable(err) {
    return new errors_1.default.ConflictError({
        message: err.message,
        context: err.context,
        code: err.code ?? 'APP_UNAVAILABLE',
    });
}
/**
 * The pending manifest was stored under an older contract and no longer decodes, so there's
 * nothing to show for review. The app opens again once it serves a different manifest.
 */
function pendingManifestUnreadable() {
    return new errors_1.default.ConflictError({
        message: 'Ghost can no longer read the changes this app is waiting for approval of.',
        code: 'APP_UNAVAILABLE',
    });
}
/**
 * The preview of `reviewed` for approval on `current`. The approved manifest shown is the one
 * the changes are compared against, so the review matches the list of changes.
 */
function approvalPreview(reviewed, current) {
    return {
        ...reviewed,
        installation: {
            id: current.id,
            status: current.status,
            revision: current.revision,
            manifest_url: current.manifest_url,
            manifest: current.manifest,
            icon_data_url: current.icon_data_url,
            changes: (0, decide_on_manifest_1.changesFrom)(current, reviewed),
        },
    };
}
/** The reviewed manifest is for a different app than the installed one. */
function forAnotherApp(appId) {
    return new errors_1.default.ValidationError({
        message: `The reviewed manifest is for ${appId}, not the app that is installed.`,
        code: 'APP_MANIFEST_OTHER_APP',
    });
}
/** The icon the installation shows once `write` is stored. */
function iconCopyKeptBy(write, current, pending) {
    switch (write.kind) {
        case 'nothing':
            return current.icon_data_url;
        case 'approve_existing':
            return write.manifestId === pending?.id ? pending.icon_data_url : current.icon_data_url;
        case 'add_approved':
        case 'add_pending':
            return write.row.iconDataUrl;
    }
}
class AppInstallationsService {
    knex;
    repository;
    onAppInstallationUpdated;
    loadManifest;
    identity;
    fetchIcon;
    sessionTokens;
    /** Re-checks in progress, by installation ID. Sessions that start together share one. */
    rechecking = new Map();
    constructor({ knex, onAppInstallationUpdated, loadManifest, identity, fetchIcon, appTokens, logging, }) {
        this.knex = knex;
        this.repository = new app_installations_repository_1.AppInstallationsRepository(knex);
        this.onAppInstallationUpdated = onAppInstallationUpdated;
        this.loadManifest = loadManifest;
        this.identity = identity;
        this.fetchIcon = fetchIcon;
        this.sessionTokens = new session_tokens_1.AppSessionTokens({
            appTokens,
            findInstallation: (id) => this.currentInstallation(id),
            logging,
        });
    }
    /** Lists installed apps, suspended ones included. Uninstalled apps aren't listed. */
    async browse() {
        return this.repository.list();
    }
    /**
     * Unlike `browse`, this also returns uninstalled apps.
     * That way their details page still works.
     */
    async read(id, { withHistory = false, executor = this.knex } = {}) {
        const installation = await this.repository.find(id, executor);
        if (!installation) {
            throw notFound();
        }
        if (withHistory) {
            installation.history = await this.historyOf(id);
        }
        return installation;
    }
    /**
     * What an app token's call is checked against: the installation's status and the scopes of
     * its approved manifest, read on every call. Null only when there's no such installation; a
     * failure to read it is an error, never a refusal.
     */
    async readAccess(id) {
        return (await this.repository.findAccess(id)) ?? null;
    }
    /**
     * Fetches and checks an app's manifest, and runs the identity check, for the publisher to
     * review. Stores nothing.
     */
    async preview(manifestUrl) {
        const { loaded, started } = await this.load(manifestUrl);
        return this.previewOf(await this.review(loaded, started));
    }
    /**
     * Installs an app after the publisher has reviewed its manifest, as previewed. Given a
     * transaction as `executor` it joins that transaction; given a plain connection it opens its
     * own.
     */
    async create(context, { manifestUrl, digest }, executor = this.knex) {
        const { loaded } = await this.fetchReviewed(manifestUrl, digest);
        const iconDataUrl = await this.fetchIcon(loaded.manifest.icon).catch(async (error) => {
            // An installed app can't be installed, whatever went wrong with its icon. The insert
            // reports the same when the app is installed after the fetch.
            throw (await this.repository.isInstalled(loaded.manifest.id))
                ? (0, app_installations_repository_1.alreadyInstalled)(loaded.manifest.id)
                : error;
        });
        const install = () => (0, ensure_transaction_1.ensureTransaction)(executor, async (transacting) => {
            const installation = await this.repository.insert(loaded, iconDataUrl, (0, decide_on_manifest_1.installChanges)(loaded), { transacting });
            await this.onAppInstallationUpdated(transacting, context, new changes_1.AppInstalled(installation));
            return installation;
        });
        // A deadlock rolls back the whole transaction, so only one this command opened can be run
        // again. A caller's transaction is the caller's to retry.
        const installation = await ((0, ensure_transaction_1.transactionOf)(executor) ? install() : (0, app_installations_repository_1.retryOnDeadlock)(install));
        await this.keepClientInStepOnCommit(executor, installation.id);
        return installation;
    }
    /**
     * Approves a reviewed manifest for an existing installation: pending changes, or the
     * same app at a new manifest URL. The installation keeps its ID and history.
     *
     * `revision` is the installation's revision when the review was shown. If the
     * installation changed since, the approval fails with a new preview, so the publisher
     * reviews again.
     *
     * Approving the manifest that's already approved, with nothing pending, writes and
     * records nothing.
     *
     * Given a transaction as `executor` it joins that transaction; given a plain connection it
     * opens its own.
     */
    async approve(context, id, { manifestUrl, digest, revision }, executor = this.knex) {
        const current = await this.repository.find(id, executor);
        if (!current) {
            throw notFound();
        }
        // Skip the fetches for an uninstalled app. Anything that changes during them is caught
        // by the revision check when storing.
        if (current.status === 'uninstalled') {
            throw uninstalled();
        }
        const checked = await this.fetchReviewed(manifestUrl, digest, current);
        const { loaded } = checked;
        if (current.revision !== revision) {
            throw await this.changedSinceReview(checked, id);
        }
        const write = await this.withIconCopy((0, decide_on_manifest_1.approvalWrite)({ current, pending: await this.pendingManifestOf(current), loaded })).catch((iconError) => ({ iconError }));
        const stored = await (0, ensure_transaction_1.ensureTransaction)(executor, async (transacting) => {
            const outcome = await this.store(current, write, { transacting });
            if (outcome.status === 'written' && outcome.value) {
                await this.onAppInstallationUpdated(transacting, context, new changes_1.AppChangesApproved(current, await this.read(id, { executor: transacting }), {
                    id: outcome.value,
                    name: loaded.manifest.name,
                }));
            }
            return outcome;
        });
        if (stored.status === 'uninstalled') {
            throw uninstalled();
        }
        if (stored.status === 'changed') {
            throw await this.changedSinceReview(checked, id);
        }
        const approved = await this.read(id, { executor });
        await this.keepClientInStepOnCommit(executor, id);
        return approved;
    }
    /**
     * Starts an app session when Admin opens an app page. Re-checks the manifest, then
     * returns the installation, which Admin decides what to show from. An active one comes with
     * an app user token for the staff user, a suspended one with the review of its pending
     * manifest. The re-check is the only fetch, so the review always matches the suspension.
     * Nothing about the session is stored.
     */
    async startSession(id, principal) {
        const staff = this.sessionTokens.staffSessionFor(principal);
        await this.recheck(id);
        const installation = await this.read(id);
        // A re-check that suspended the app, or an uninstall, ends its tokens
        await this.sessionTokens.keepClientInStep(id);
        // Uninstalled after the re-check, or during a re-check this session shared.
        if (installation.status === 'uninstalled') {
            throw notInstalled();
        }
        if (installation.status !== 'active') {
            return this.sessionWithoutToken(installation);
        }
        // Null when the app was suspended while issuing, which reconciled its client again
        const token = await this.sessionTokens.issue(installation, staff);
        return token
            ? { installation, token, preview: null }
            : this.sessionWithoutToken(await this.read(id));
    }
    async sessionWithoutToken(installation) {
        const preview = installation.status === 'suspended' ? await this.pendingPreviewOf(installation) : null;
        return { installation, token: null, preview };
    }
    /** A fresh app user token for a session started at `revision`; see `AppSessionTokens.renew`. */
    createToken(id, revision, principal) {
        return this.sessionTokens.renew(id, revision, principal);
    }
    /**
     * Uninstalls an app. The row is kept as a record of what was installed.
     *
     * Uninstalling an app that's already uninstalled does nothing, so a repeated request
     * doesn't add a second entry to the history.
     *
     * Given a transaction as `executor` it joins that transaction, which mustn't have made a
     * plain read yet; given a plain connection it opens its own.
     */
    async uninstall(context, id, executor = this.knex) {
        await (0, ensure_transaction_1.ensureTransaction)(executor, async (transacting) => {
            // Before any plain read, which would fix the snapshot and miss a manifest applied meanwhile.
            await this.repository.lock(id, { transacting });
            const installation = await this.read(id, { executor: transacting });
            if (await this.repository.uninstall(id, { transacting })) {
                await this.onAppInstallationUpdated(transacting, context, new changes_1.AppUninstalled(installation, await this.read(id, { executor: transacting })));
            }
        });
        await this.keepClientInStepOnCommit(executor, id);
    }
    /**
     * Brings the installation's OAuth client in step with a change once it's committed. A
     * transaction this command opened has committed by now; a caller's commits later, so the
     * client follows when it does, and stays as it was if the caller rolls back.
     */
    async keepClientInStepOnCommit(executor, id) {
        const transaction = (0, ensure_transaction_1.transactionOf)(executor);
        if (!transaction) {
            await this.sessionTokens.keepClientInStep(id);
            return;
        }
        transaction.executionPromise.then(() => this.sessionTokens.keepClientInStep(id), 
        // Rolled back: nothing changed
        () => { });
    }
    async historyOf(id) {
        const { manifests, actions } = await this.repository.historyRows(id);
        return (0, history_1.buildHistory)(manifests, actions, await this.repository.loadManifestContents((0, history_1.approvalManifestIds)(actions)));
    }
    /**
     * What the site holds manifests signed with an identity key to: that key, and the backend
     * keys replaced on any installation of the app signed with it.
     */
    async pinnedIdentityOf(appId, identityKeyThumbprint) {
        return {
            identityKeyThumbprint,
            retiredBackendKeys: await this.repository.retiredBackendKeysOf(appId, identityKeyThumbprint),
        };
    }
    /**
     * Loads a manifest with its origin's challenge already on the way, so the two requests
     * run together rather than one after the other.
     */
    async load(manifestUrl) {
        const started = this.identity.challenge(manifestUrl);
        return { loaded: await this.loadManifest(manifestUrl), started };
    }
    /**
     * Runs the identity check on a manifest a publisher is to review, against `installation`,
     * or else the site's installation of that app, if it has one. Without one, a manifest
     * signed with the same key as an ended installation still can't name a backend key it
     * replaced, so uninstalling and installing again can't bring a retired key back.
     */
    async review(loaded, started, installation) {
        const current = installation ?? (await this.repository.currentInstallationOf(loaded.manifest.id)) ?? null;
        const pinned = await this.pinnedIdentityOf(loaded.manifest.id, current?.identity_key_thumbprint ?? loaded.identityKeyThumbprint);
        const { trustedOrigins } = await this.identity.check(loaded, pinned, started);
        return { loaded, trustedOrigins, installation: current };
    }
    /**
     * Shows the icon approving would store. A reused row shows its stored copy without a
     * fetch, so the review works even if the icon URL stopped loading. The digest doesn't
     * cover the icon, so confirming fetches it again.
     */
    async previewOf({ loaded, trustedOrigins, installation: current, }) {
        const reviewed = {
            manifest_url: loaded.manifestUrl,
            manifest: loaded.manifest,
            digest: loaded.digest,
            trusted_origins: trustedOrigins,
        };
        if (!current) {
            return {
                ...reviewed,
                icon_data_url: await this.fetchIcon(loaded.manifest.icon),
                installation: null,
            };
        }
        const pending = await this.pendingManifestOf(current);
        const write = await this.withIconCopy((0, decide_on_manifest_1.approvalWrite)({ current, pending, loaded }));
        const iconDataUrl = iconCopyKeptBy(write, current, pending);
        return approvalPreview({ ...reviewed, icon_data_url: iconDataUrl }, current);
    }
    /**
     * The review of a suspended installation's pending manifest, with its changes from the
     * approved manifest as an approval would find them.
     */
    async pendingPreviewOf(suspended) {
        const pendingId = suspended.pending_manifest_id;
        // Manifest rows never change, so this is the pending manifest as the installation was read.
        const pending = pendingId ? await this.repository.findPendingManifest(pendingId) : undefined;
        if (!pending) {
            throw pendingManifestUnreadable();
        }
        const reviewed = {
            manifest_url: pending.manifest_url,
            manifest: pending.manifest,
            digest: pending.digest,
            icon_data_url: pending.icon_data_url,
            trusted_origins: this.identity.trustedOriginsOf(pending.manifest_url),
        };
        return approvalPreview(reviewed, suspended);
    }
    /**
     * Fetches the icon for a write that adds a row, before the transaction opens so it never
     * waits on the app. Other writes skip the fetch, so a stored copy never changes.
     */
    async withIconCopy(write) {
        switch (write.kind) {
            case 'nothing':
            case 'approve_existing':
                return write;
            case 'add_approved':
            case 'add_pending': {
                const iconDataUrl = await this.fetchIcon(write.row.loaded.manifest.icon);
                return { kind: write.kind, row: { ...write.row, iconDataUrl } };
            }
        }
    }
    /**
     * Fetches the manifest again, runs the identity check again, and checks its digest
     * matches the one the publisher reviewed. For an existing installation, the manifest must
     * be for its app, and is checked against its pinned keys. If the digest doesn't match,
     * the error carries a new preview so they can review the new version.
     */
    async fetchReviewed(manifestUrl, digest, installation) {
        const { loaded, started } = await this.load(manifestUrl);
        if (installation && loaded.manifest.id !== installation.app_id) {
            throw forAnotherApp(loaded.manifest.id);
        }
        const checked = await this.review(loaded, started, installation);
        if (loaded.digest !== digest) {
            throw new errors_1.default.ConflictError({
                message: 'The app changed while it was being reviewed.',
                code: 'APP_MANIFEST_CHANGED',
                errorDetails: await this.previewOf(checked),
            });
        }
        return checked;
    }
    /**
     * The installation changed since the review, so the error carries a new preview of it as
     * it is now, unless it has been uninstalled and there's nothing left to review.
     */
    async changedSinceReview(checked, id) {
        const installation = await this.currentInstallation(id);
        if (!installation) {
            return uninstalled();
        }
        return new errors_1.default.ConflictError({
            message: 'The installation changed while the app was being reviewed.',
            code: 'APP_INSTALLATION_CHANGED',
            errorDetails: await this.previewOf({ ...checked, installation }),
        });
    }
    /** The pending manifest's ID, digest and icon copy, or null if nothing is pending. */
    async pendingManifestOf(installation) {
        const id = installation.pending_manifest_id;
        if (id === null) {
            return null;
        }
        const pending = await this.repository.findDigestAndIcon(id);
        return pending ? { id, ...pending } : null;
    }
    /**
     * Applies a write planned from `current`, unless the installation changed since. Returns
     * the newly approved or pending manifest's ID, or null for `nothing`. Throws the error of an
     * icon fetch that failed, but only once the installation is known to be unchanged.
     */
    store(current, write, { transacting }) {
        return this.repository.whileUnchanged(current, async (locked) => {
            // Thrown under the lock, so an uninstall or change during the icon fetch wins.
            if ('iconError' in write) {
                throw write.iconError;
            }
            switch (write.kind) {
                case 'nothing':
                    return null;
                case 'approve_existing':
                    await locked.activate(write.manifestId);
                    return write.manifestId;
                case 'add_approved': {
                    const added = await locked.addManifest(write.row);
                    await locked.activate(added);
                    return added;
                }
                case 'add_pending': {
                    const added = await locked.addManifest(write.row);
                    await locked.suspend(added);
                    return added;
                }
                default: {
                    const _exhaustive = write;
                    throw new errors_1.default.InternalServerError({
                        message: `Unhandled manifest write: ${JSON.stringify(_exhaustive)}`,
                    });
                }
            }
        }, { transacting });
    }
    recheck(id) {
        const inFlight = this.rechecking.get(id);
        if (inFlight) {
            return inFlight;
        }
        const run = this.recheckOnce(id).finally(() => this.rechecking.delete(id));
        this.rechecking.set(id, run);
        return run;
    }
    /**
     * Fetches the app's manifest again from its approved manifest URL and stores what
     * changed. Silent changes are applied. Changes that need approval become the pending
     * manifest, which suspends the app. No person made these changes, so nothing goes into
     * the staff history; the manifest rows record them.
     *
     * If the manifest can't be loaded, fails the identity check, or is for a different app,
     * the app is broken or its URL now serves someone else. The session then fails instead of
     * running the approved manifest, with the failure's own code. So does an icon that can't
     * be loaded when a new row needs storing, even for a silent change; a re-check that stores
     * nothing doesn't fetch it. The challenge goes out with the manifest fetch, so a session
     * start waits for one round trip to the app, not two.
     *
     * Everything is looked up by installation ID, never app ID, so a re-check that started
     * before an uninstall can't bring that installation back or change a newer installation
     * of the same app. If the installation changed while the manifest was loading, the
     * re-check does nothing, because the loaded manifest may be older than that change.
     */
    async recheckOnce(id) {
        const before = await this.currentInstallation(id);
        if (!before) {
            throw notInstalled();
        }
        let write;
        try {
            // The retired keys are read while the manifest loads.
            const [fetched, pinned] = await Promise.all([
                this.load(before.manifest_url),
                this.pinnedIdentityOf(before.app_id, before.identity_key_thumbprint),
            ]);
            const { loaded } = fetched;
            if (loaded.manifest.id !== before.app_id) {
                throw new errors_1.default.ValidationError({
                    message: `${before.manifest_url} now serves ${loaded.manifest.id}.`,
                    code: 'APP_MANIFEST_OTHER_APP',
                });
            }
            await this.identity.check(loaded, pinned, fetched.started);
            write = await this.withIconCopy((0, decide_on_manifest_1.recheckWrite)({ current: before, pending: await this.pendingManifestOf(before), loaded }));
        }
        catch (err) {
            // A ValidationError means the app served something that can't be used. Anything else
            // is a fault in Ghost, which fails the session as it is.
            if (!(err instanceof errors_1.default.ValidationError)) {
                throw err;
            }
            return this.unavailableUnlessChanged(before, err);
        }
        const stored = await this.knex.transaction((transacting) => this.store(before, write, { transacting }));
        if (stored.status === 'uninstalled') {
            throw notInstalled();
        }
    }
    /** The installation, unless it doesn't exist or has been uninstalled. */
    async currentInstallation(id) {
        const installation = await this.repository.find(id);
        return installation?.status === 'uninstalled' ? undefined : installation;
    }
    /**
     * Fails the session with why the manifest couldn't be used in the error's context, which
     * the request log records. If the installation changed while the manifest was loading, it
     * may no longer use that URL, so the session returns the installation as it is instead.
     */
    async unavailableUnlessChanged(before, err) {
        const current = await this.currentInstallation(before.id);
        if (!current) {
            throw notInstalled();
        }
        if (current.revision !== before.revision) {
            return;
        }
        throw unavailable(err);
    }
}
exports.AppInstallationsService = AppInstallationsService;
