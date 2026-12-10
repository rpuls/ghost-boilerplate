"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const table_importer_1 = require("./table-importer");
const random_1 = require("../utils/random");
const date_1 = require("../../../lib/db-types/date");
class MembersStatusEventsImporter extends table_importer_1.TableImporter {
    static table = 'members_status_events';
    static dependencies = ['members'];
    constructor(knex, transaction) {
        super(MembersStatusEventsImporter.table, knex, transaction);
    }
    async import(quantity) {
        let offset = 0;
        const limit = 100000;
        while (true) {
            const members = await this.transaction
                .select('id', 'created_at', 'status')
                .from('members')
                .limit(limit)
                .offset(offset);
            if (members.length === 0) {
                break;
            }
            await this.importForEach(members, quantity !== undefined ? quantity / members.length : 2);
            offset += limit;
        }
    }
    setReferencedModel(model) {
        this.events = [
            {
                id: this.fastFakeObjectId(),
                member_id: model.id,
                from_status: null,
                to_status: 'free',
                created_at: (0, date_1.toDatabaseDate)(model.created_at),
            },
        ];
        if (model.status !== 'free') {
            this.events.push({
                id: this.fastFakeObjectId(),
                member_id: model.id,
                from_status: 'free',
                to_status: model.status,
                created_at: (0, date_1.toDatabaseDate)((0, random_1.randomDateBetween)(model.created_at, new Date())),
            });
        }
    }
    generate() {
        const event = this.events.pop();
        if (!event) {
            return null;
        }
        return event;
    }
}
module.exports = MembersStatusEventsImporter;
