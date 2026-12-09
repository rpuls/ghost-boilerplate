"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppUninstalled = exports.AppChangesApproved = exports.AppInstalled = void 0;
const changes_1 = require("../../lib/changes");
/** An app was installed. */
class AppInstalled extends (0, changes_1.Added)('AppInstalled') {
}
exports.AppInstalled = AppInstalled;
/** A change to an installed app's manifest was approved. */
class AppChangesApproved extends (0, changes_1.Edited)('AppChangesApproved') {
    /**
     * The manifest the approval stored, with the name the app gives itself in it. It is not always
     * the manifest the installation now runs: an approval can store a manifest that still waits on
     * something else.
     */
    approvedManifest;
    constructor(previous, next, approvedManifest) {
        super(previous, next);
        this.approvedManifest = approvedManifest;
    }
}
exports.AppChangesApproved = AppChangesApproved;
/**
 * An app was uninstalled. The installation is kept as a record of what was installed, so this
 * is an edit of it: `previous` is the installation while installed, `next` once uninstalled.
 */
class AppUninstalled extends (0, changes_1.Edited)('AppUninstalled') {
}
exports.AppUninstalled = AppUninstalled;
