"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mail = void 0;
const module_1 = require("#support/module");
const sender_policy_1 = require("./sender-policy");
/**
 * Ghost's mail policy. Its public interface holds one `SenderPolicy`, built
 * once from the getters bootstrap passes; starting reads none of them.
 */
exports.mail = (0, module_1.defineModule)('Mail', {
    create: (dependencies) => ({
        senderPolicy: new sender_policy_1.SenderPolicy(dependencies),
    }),
});
