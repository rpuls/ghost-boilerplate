"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RedisPresenceStore = void 0;
const node_crypto_1 = require("node:crypto");
const errors_1 = require("@tryghost/errors");
const presence_store_1 = require("./presence-store");
function settled(results) {
    if (results === null) {
        throw new errors_1.InternalServerError({ message: 'Presence pipeline returned no results' });
    }
    for (const [error] of results) {
        if (error) {
            throw error;
        }
    }
    return results;
}
/** A WITHSCORES reply is a flat list of member, score, member, score. */
function scored(flat) {
    const result = [];
    for (let i = 0; i + 1 < flat.length; i += 2) {
        result.push([flat[i], Number(flat[i + 1])]);
    }
    return result;
}
/** Above any timestamp, and below 2^53 so every number is one a score holds exactly. */
const NUMBER_BASE = 2 ** 52;
function leases(flat) {
    const found = { locks: new Map(), claims: [] };
    for (const [element, score] of scored(flat)) {
        const parts = element.split(':').length;
        if (parts === 2) {
            found.locks.set(element, score);
        }
        else if (parts === 5) {
            const cut = element.lastIndexOf(':');
            const member = element.slice(0, cut);
            found.claims.push({
                element,
                member,
                document: (0, presence_store_1.documentOf)(member),
                number: Number(element.slice(cut + 1)),
                asked: score,
            });
        }
    }
    return found;
}
function holding(found) {
    return found.claims.filter((claim) => found.locks.get(claim.document) === claim.number);
}
class RedisPresenceStore {
    kind = 'redis';
    key;
    leaseKey;
    client;
    constructor(options) {
        this.client = options.client;
        this.key = options.key;
        this.leaseKey = options.leaseKey;
    }
    /** PEXPIRE must directly follow ZADD so a new key never lacks a TTL; no MULTI, the commands commute. */
    async touch(member, now, retentionMs) {
        settled(await this.client
            .pipeline()
            .zadd(this.key, now, member)
            .pexpire(this.key, retentionMs)
            .zremrangebyscore(this.key, '-inf', now - retentionMs)
            .exec());
    }
    async read(since) {
        const flat = await this.client.zrangebyscore(this.key, since, '+inf', 'WITHSCORES');
        return scored(flat).map(([member, ts]) => ({ member, ts }));
    }
    async remove(member, since) {
        const [, released] = await Promise.all([
            this.client.zrem(this.key, member),
            this.release(member, since),
        ]);
        return released;
    }
    /**
     * Nothing here decides who holds a document from what it read. A free
     * document goes to whichever ZADD NX on its lock Redis runs first, and a
     * lock or claim that lapsed is dropped by its own score, so a write that
     * lands late changes nothing made since it read.
     */
    async hold(member, { now, since, retentionMs }, take = false) {
        const document = (0, presence_store_1.documentOf)(member);
        let found = await this.live(since);
        const previous = holding(found).find((claim) => claim.document === document)?.member ?? null;
        // Twice at most: a claim dropped just as it was renewed is made again.
        for (let attempt = 0; attempt < 2; attempt += 1) {
            const holder = holding(found).find((claim) => claim.document === document);
            if (holder && holder.member !== member && !take) {
                break;
            }
            const pipeline = this.client.pipeline();
            if (holder?.member === member) {
                // XX: a claim dropped since it was read stays dropped.
                pipeline.zadd(this.leaseKey, 'XX', now, holder.element);
                pipeline.pexpire(this.leaseKey, retentionMs);
            }
            else {
                const number = NUMBER_BASE + (0, node_crypto_1.randomInt)(2 ** 48 - 1);
                pipeline.zadd(this.leaseKey, now, `${member}:${number}`);
                pipeline.pexpire(this.leaseKey, retentionMs);
                const lapsed = found.locks.get(document);
                if (take) {
                    pipeline.zadd(this.leaseKey, number, document);
                }
                else {
                    if (lapsed !== undefined) {
                        pipeline.zremrangebyscore(this.leaseKey, lapsed, lapsed);
                    }
                    pipeline.zadd(this.leaseKey, 'NX', number, document);
                }
            }
            for (const [locked, number] of found.locks) {
                const kept = found.claims.some((claim) => claim.document === locked && claim.number === number);
                if (locked !== document && !kept) {
                    pipeline.zremrangebyscore(this.leaseKey, number, number);
                }
            }
            const results = settled(await pipeline
                .zremrangebyscore(this.leaseKey, '-inf', since - 1)
                .zrangebyscore(this.leaseKey, since, '+inf', 'WITHSCORES')
                .exec());
            found = leases(results[results.length - 1][1]);
            if (holding(found).some((claim) => claim.document === document)) {
                break;
            }
        }
        return { holders: holding(found).map((claim) => claim.member), previous };
    }
    async holders(since) {
        return holding(await this.live(since)).map((claim) => claim.member);
    }
    async release(member, since) {
        const found = leases(await this.client.zrangebyscore(this.leaseKey, '-inf', '+inf', 'WITHSCORES'));
        const own = found.claims.filter((claim) => claim.member === member);
        if (own.length === 0) {
            return false;
        }
        const held = holding(found).some((claim) => claim.member === member && claim.asked >= since);
        const pipeline = this.client.pipeline();
        for (const { number } of own) {
            // The lock goes only while it still names this claim.
            pipeline.zremrangebyscore(this.leaseKey, number, number);
        }
        settled(await pipeline.zrem(this.leaseKey, ...own.map((claim) => claim.element)).exec());
        return held;
    }
    /** Locks, and the claims that have not lapsed. A lock's score is above every time, so it is always read. */
    async live(since) {
        return leases(await this.client.zrangebyscore(this.leaseKey, since, '+inf', 'WITHSCORES'));
    }
}
exports.RedisPresenceStore = RedisPresenceStore;
