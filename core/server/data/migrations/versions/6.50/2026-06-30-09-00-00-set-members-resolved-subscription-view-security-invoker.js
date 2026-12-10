"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
const logging_1 = __importDefault(require("@tryghost/logging"));
const commands = __importStar(require("../../../schema/commands"));
const views = __importStar(require("../../../schema/views"));
// The members_resolved_subscription view shipped in 6.45 was created without an
// explicit security context, so MySQL stamped it with `SQL SECURITY DEFINER`
// bound to the account that ran the migration. That makes the view non-portable:
// once a database is restored under a different MySQL user (Ghost(Pro) restores,
// self-host server moves) the view errors at query time because the original
// account does not exist on the target, and the account name leaks into every
// mysqldump. Recreate it through commands.createViewOrReplace, which forces
// `SQL SECURITY INVOKER` on MySQL. CREATE OR REPLACE swaps the definition in
// place, so existing installs are fixed without dropping the view.
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Recreating members_resolved_subscription view with SQL SECURITY INVOKER');
    await commands.createViewOrReplace('members_resolved_subscription', views.members_resolved_subscription, knex);
}, async function down(knex) {
    logging_1.default.info('Recreating members_resolved_subscription view with default security');
    await knex.schema.createViewOrReplace('members_resolved_subscription', function (view) {
        view.as(knex.raw(views.members_resolved_subscription));
    });
});
