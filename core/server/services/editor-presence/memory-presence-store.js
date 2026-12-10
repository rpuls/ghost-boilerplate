"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MemoryPresenceStore = void 0;
const presence_store_1 = require("./presence-store");
class MemoryPresenceStore {
    kind = 'memory';
    entries = new Map();
    /** By document. */
    holds = new Map();
    async touch(member, now, retentionMs) {
        const current = this.entries.get(member);
        if (current === undefined || current < now) {
            this.entries.set(member, now);
        }
        const cutoff = now - retentionMs;
        for (const [key, ts] of this.entries) {
            if (ts < cutoff) {
                this.entries.delete(key);
            }
        }
    }
    async read(since) {
        const result = [];
        for (const [member, ts] of this.entries) {
            if (ts >= since) {
                result.push({ member, ts });
            }
        }
        return result;
    }
    async remove(member, since) {
        this.entries.delete(member);
        return this.release(member, since);
    }
    async hold(member, { now, since }, take = false) {
        const document = (0, presence_store_1.documentOf)(member);
        const held = this.holds.get(document);
        const previous = held && held.renewed >= since ? held.member : null;
        if (take || previous === null || previous === member) {
            this.holds.set(document, { member, renewed: now });
        }
        return { holders: await this.holders(since), previous };
    }
    async holders(since) {
        return [...this.holds.values()]
            .filter(({ renewed }) => renewed >= since)
            .map(({ member }) => member);
    }
    async release(member, since) {
        const document = (0, presence_store_1.documentOf)(member);
        const held = this.holds.get(document);
        if (held?.member !== member) {
            return false;
        }
        this.holds.delete(document);
        return held.renewed >= since;
    }
    get size() {
        return this.entries.size;
    }
}
exports.MemoryPresenceStore = MemoryPresenceStore;
