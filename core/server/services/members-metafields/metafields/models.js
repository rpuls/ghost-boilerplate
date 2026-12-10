"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Definition = void 0;
const zod_1 = require("zod");
const metafield_types_1 = require("@tryghost/metafield-types");
const metafield_types_2 = require("@tryghost/metafield-types");
const identity_1 = require("@tryghost/metafield-types/identity");
const schema_1 = require("./schema");
// Its type and settings are one value, so a field can't carry settings its type doesn't take.
exports.Definition = (0, metafield_types_1.withTypedSettings)({
    id: zod_1.z.string(),
    namespace: identity_1.NamespaceSchema,
    key: identity_1.KeySchema,
    name: zod_1.z.string(),
    status: schema_1.FieldStatusSchema,
    access: zod_1.z.object({ member: metafield_types_2.MemberAccessSchema }),
    createdAt: zod_1.z.date(),
    updatedAt: zod_1.z.date().nullable(),
}, metafield_types_1.READ_SETTINGS);
