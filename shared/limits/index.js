"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.limits = void 0;
const module_1 = require("#support/module");
const limit_service_1 = require("@tryghost/limit-service");
const load_host_limits_1 = require("./load-host-limits");
/**
 * Ghost's limits. Its public interface is one `LimitService`, built once;
 * each start loads the host's limits into it again.
 */
exports.limits = (0, module_1.defineModule)('Limits', {
    create: () => new limit_service_1.LimitService(),
    start: (limitService, dependencies) => (0, load_host_limits_1.loadHostLimits)(limitService, dependencies),
});
