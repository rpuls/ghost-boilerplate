"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// Preferably I could use `createIrreversibleMigration` here like
// `createIrreversibleMigration(createDropColumnMigration(...).up)` but
// that seems to throw some obscure error that I'm not sure about... something
// to look into for the future
exports.default = {
    // @ts-expect-error empty column definition; down is replaced below
    ...(0, utils_1.createDropColumnMigration)('members', 'subscribed', {}),
    down: async () => {
        // no-op: we're setting this migration to irreversible so we won't
        // execute the `down`
    },
    config: {
        irreversible: true,
    },
};
