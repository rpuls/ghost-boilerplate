"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EditorPresenceService = exports.DEFAULT_STORE_TIMEOUT_MS = exports.MIN_RETENTION_MS = exports.DEFAULT_RETENTION_MS = exports.DEFAULT_LEASE_WINDOW_MS = exports.DEFAULT_ACTIVE_WINDOW_MS = void 0;
exports.resolveRetentionMs = resolveRetentionMs;
const zod_1 = require("zod");
const errors_1 = require("@tryghost/errors");
const presence_store_1 = require("./presence-store");
const objectId = zod_1.z.string().regex(/^[a-f0-9]{24}$/i);
const resourceSchema = zod_1.z.object({ id: objectId, type: zod_1.z.enum(presence_store_1.RESOURCE_TYPES) }).strict();
/** Chosen by the client for one editor tab. No colon: that separates the parts of a member. */
const tabId = zod_1.z.string().regex(/^[a-z0-9-]{8,36}$/i);
const pollSchema = zod_1.z
    .object({
    resources: zod_1.z.array(resourceSchema).max(50).default([]),
    editing: resourceSchema.optional(),
    tab: tabId.optional(),
    /** `hold` holds the edited document if nobody does, `take` whoever does, and `watch` only asks. */
    lease: zod_1.z.enum(['hold', 'take', 'watch']).optional(),
})
    .strict()
    .refine((value) => !value.lease || value.editing, {
    path: ['lease'],
    message: 'A lease needs the document being edited',
})
    // Without one, a user's tabs are a single member and would each be told the lease is theirs.
    .refine((value) => !value.lease || value.tab, {
    path: ['tab'],
    message: 'A lease needs the tab that asks for it',
});
const leaveSchema = zod_1.z.object({ resource: resourceSchema, tab: tabId.optional() }).strict();
exports.DEFAULT_ACTIVE_WINDOW_MS = 60_000;
/** Longer than the active window: a hidden tab's timers slow to one a minute, and it must not lose its place. */
exports.DEFAULT_LEASE_WINDOW_MS = 150_000;
exports.DEFAULT_RETENTION_MS = exports.DEFAULT_LEASE_WINDOW_MS;
/** A retention below the lease window would expire the lease key under a hold that had not lapsed. */
exports.MIN_RETENTION_MS = exports.DEFAULT_LEASE_WINDOW_MS;
/** A store call past this answers 503; ioredis has no deadline of its own on a stalled connection. */
exports.DEFAULT_STORE_TIMEOUT_MS = 2_000;
/** The `ttl` (seconds) on the `cache:presence` adapter, or the default when absent or invalid. */
function resolveRetentionMs(ttlSeconds) {
    if (typeof ttlSeconds !== 'number' || !Number.isFinite(ttlSeconds) || ttlSeconds <= 0) {
        return exports.DEFAULT_RETENTION_MS;
    }
    return Math.max(exports.MIN_RETENTION_MS, Math.round(ttlSeconds * 1000));
}
function failureReason(error) {
    const details = error;
    const message = typeof details.message === 'string' ? details.message : '';
    if (message.startsWith('NOPERM')) {
        return 'noperm';
    }
    // ioredis rejects at once with this message while disconnected and enableOfflineQueue is off.
    if (message.includes('enableOfflineQueue')) {
        return 'offline';
    }
    if (typeof details.code === 'string') {
        return details.code;
    }
    // Redis replies such as READONLY, LOADING or WRONGTYPE arrive as a ReplyError with no code.
    if (details.name === 'ReplyError' && message) {
        return message.split(' ')[0].toLowerCase();
    }
    return typeof details.name === 'string' ? details.name : 'Error';
}
function withDeadline(run, ms) {
    // Started before the timer: a store that throws synchronously must not leave one armed.
    const pending = run();
    let timer;
    const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => {
            reject(new errors_1.InternalServerError({
                message: `Presence store did not answer within ${ms}ms`,
                code: 'timeout',
            }));
        }, ms);
    });
    return Promise.race([pending, deadline]).finally(() => clearTimeout(timer));
}
function isFor(member, resource) {
    const decoded = (0, presence_store_1.decodeMember)(member);
    return decoded?.type === resource.type && decoded.resourceId === resource.id;
}
function sameUser(member, other) {
    const userId = (0, presence_store_1.decodeMember)(member)?.userId;
    return userId !== undefined && userId === (0, presence_store_1.decodeMember)(other)?.userId;
}
/** `holder` is the member holding the caller's document once the hold is done, `previous` the one before it. */
function holdResult(caller, take, previous, holder) {
    if (holder === undefined) {
        return 'unheld';
    }
    if (holder !== caller) {
        return sameUser(holder, caller) ? 'held-by-own-tab' : 'held-by-other-user';
    }
    if (previous === caller) {
        return 'renewed';
    }
    if (previous === null) {
        return take ? 'took' : 'acquired';
    }
    if (!take) {
        return 'acquired';
    }
    return sameUser(previous, caller) ? 'took-from-own-tab' : 'took-from-other-user';
}
function parse(schema, input) {
    const result = schema.safeParse(input);
    if (!result.success) {
        throw new errors_1.ValidationError({
            message: 'Invalid presence request',
            context: result.error.issues
                .map((issue) => issue.path.length > 0 ? `${issue.path.join('.')}: ${issue.message}` : issue.message)
                .join('; '),
        });
    }
    return result.data;
}
class EditorPresenceService {
    store;
    metrics;
    leaseFlag;
    now;
    activeWindowMs;
    leaseWindowMs;
    retentionMs;
    storeTimeoutMs;
    constructor(options) {
        this.store = options.store;
        this.now = options.now ?? Date.now;
        this.metrics = options.metrics;
        this.leaseFlag = options.leaseFlag;
        this.activeWindowMs = options.activeWindowMs ?? exports.DEFAULT_ACTIVE_WINDOW_MS;
        this.leaseWindowMs = options.leaseWindowMs ?? exports.DEFAULT_LEASE_WINDOW_MS;
        this.retentionMs = options.retentionMs ?? exports.DEFAULT_RETENTION_MS;
        this.storeTimeoutMs = options.storeTimeoutMs ?? exports.DEFAULT_STORE_TIMEOUT_MS;
    }
    get storeKind() {
        return this.store.kind;
    }
    /**
     * Record that `userId` has `editing` open, then return everyone else active on
     * the requested resources. Callers see only the ids they asked about. `tab`
     * keeps each of the caller's editor tabs as its own member, so closing one
     * does not clear the others. With `lease`, the answer also names the user
     * whose tab holds the document.
     */
    async poll(userId, input) {
        const { resources, editing, tab, lease } = parse(pollSchema, input);
        const now = this.now();
        const requested = new Set(resources.map((resource) => resource.id));
        if (editing) {
            requested.add(editing.id);
        }
        if (requested.size === 0) {
            return { active: [], serverTime: now };
        }
        const started = performance.now();
        const measured = {
            write: Boolean(editing),
            lease: lease ?? 'none',
            ...(this.leaseFlag ? { leaseFlag: this.leaseFlag() } : {}),
        };
        try {
            const caller = editing && (0, presence_store_1.encodeMember)({ type: editing.type, resourceId: editing.id, userId, tab });
            if (caller) {
                await this.fromStore('touch', () => this.store.touch(caller, now, this.retentionMs));
            }
            const answer = caller && lease ? await this.lease(caller, lease, now) : undefined;
            const stored = await this.fromStore('read', () => this.store.read(now - this.activeWindowMs));
            const holder = editing && answer?.holders.find((member) => isFor(member, editing));
            const who = holder ? (0, presence_store_1.decodeMember)(holder) : null;
            const held = who ? { userId: who.userId, mine: holder === caller } : null;
            const elapsed = performance.now() - started;
            // A user with the document open in several tabs is reported once, with the latest heartbeat.
            const activeSince = now - this.activeWindowMs;
            const latest = new Map();
            for (const { member, ts } of stored) {
                const decoded = (0, presence_store_1.decodeMember)(member);
                if (ts < activeSince ||
                    !decoded ||
                    decoded.userId === userId ||
                    !requested.has(decoded.resourceId)) {
                    continue;
                }
                const key = `${decoded.resourceId}:${decoded.userId}`;
                const seen = latest.get(key);
                if (!seen || ts > seen.ts) {
                    latest.set(key, {
                        userId: decoded.userId,
                        resourceId: decoded.resourceId,
                        resourceType: decoded.type,
                        ts,
                    });
                }
            }
            const active = [...latest.values()];
            this.record('presence-poll', elapsed, {
                outcome: 'ok',
                ...measured,
                ...(answer ? { leaseResult: answer.result } : {}),
                ...(editing
                    ? { others: active.filter(({ resourceId }) => resourceId === editing.id).length }
                    : {}),
            });
            return {
                active,
                ...(answer ? { lease: held } : {}),
                serverTime: now,
            };
        }
        catch (error) {
            this.record('presence-poll', performance.now() - started, { outcome: 'error', ...measured });
            throw error;
        }
    }
    /**
     * Answers the member holding each document. `hold` holds the caller's if
     * nobody does and `take` holds it whoever does. `watch` only reads, after
     * giving up any hold the caller had, so a tab that stopped editing is never
     * left holding its document.
     */
    async lease(caller, mode, now) {
        const since = now - this.leaseWindowMs;
        if (mode !== 'watch') {
            const time = { now, since, retentionMs: this.retentionMs };
            const take = mode === 'take';
            const { holders, previous } = await this.fromStore('hold', () => this.store.hold(caller, time, take));
            const holder = holders.find((member) => (0, presence_store_1.documentOf)(member) === (0, presence_store_1.documentOf)(caller));
            return { holders, result: holdResult(caller, take, previous, holder) };
        }
        const holders = await this.fromStore('holders', () => this.store.holders(since));
        if (!holders.includes(caller)) {
            return { holders, result: 'watched' };
        }
        const released = await this.fromStore('release', () => this.store.release(caller, since));
        // Read again: what was read before giving it up may not be who holds it now.
        return {
            holders: await this.fromStore('holders', () => this.store.holders(since)),
            result: released ? 'released' : 'watched',
        };
    }
    async leave(userId, input) {
        const { resource, tab } = parse(leaveSchema, input);
        const started = performance.now();
        const measured = this.leaseFlag ? { leaseFlag: this.leaseFlag() } : {};
        const since = this.now() - this.leaseWindowMs;
        try {
            const released = await this.fromStore('remove', () => this.store.remove((0, presence_store_1.encodeMember)({ type: resource.type, resourceId: resource.id, userId, tab }), since));
            this.record('presence-leave', performance.now() - started, {
                outcome: 'ok',
                released,
                ...measured,
            });
        }
        catch (error) {
            this.record('presence-leave', performance.now() - started, { outcome: 'error', ...measured });
            throw error;
        }
    }
    /** A store failure is a 503, never a 500: editing does not depend on presence and clients back off. */
    async fromStore(operation, run) {
        try {
            return await withDeadline(run, this.storeTimeoutMs);
        }
        catch (error) {
            this.metrics?.metric('presence-degraded', {
                feature: 'presence',
                store: this.store.kind,
                operation,
                reason: failureReason(error),
            });
            throw new errors_1.InternalServerError({
                statusCode: 503,
                errorType: 'ServiceUnavailableError',
                level: 'normal',
                message: 'Presence is temporarily unavailable',
                // Set here so the store's own code (a socket error, `timeout`) stays out of the response.
                code: 'PRESENCE_UNAVAILABLE',
                err: error instanceof Error ? error : undefined,
            });
        }
    }
    record(name, durationMs, extra) {
        this.metrics?.metric(name, {
            feature: 'presence',
            store: this.store.kind,
            value: durationMs,
            ...extra,
        });
    }
}
exports.EditorPresenceService = EditorPresenceService;
