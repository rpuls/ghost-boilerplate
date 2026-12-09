"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.metafieldsFor = metafieldsFor;
const bindings_service_1 = require("./bindings-service");
const definitions_service_1 = require("./definitions-service");
const namespaces_1 = require("./namespaces");
const queries_1 = require("./queries");
const values_service_1 = require("./values-service");
/**
 * Wires metafields for a resource from the namespaces registered on it and what the resource
 * decides for itself: how many definitions each namespace may hold, who reaches a namespace nobody
 * registered, and how each change is recorded.
 */
function metafieldsFor(resource, wiring) {
    const { knex, tracking } = wiring;
    const namespaces = (0, namespaces_1.createNamespaces)(wiring.namespaces, {
        unowned: wiring.unowned,
        definitionLimit: wiring.definitionLimit,
        storedLevelFor: resource.storedLevelFor,
    });
    const fields = (0, queries_1.fieldSource)(resource, namespaces);
    const definitions = new definitions_service_1.MetafieldDefinitionsService({
        knex,
        fields,
        onDefinitionUpdated: wiring.onDefinitionUpdated,
        namespaces,
        tracking,
        labs: wiring.labs,
    });
    // The values service reads the definitions itself, through the same field source, for the
    // reference data it needs: a value referencing its definition, not a boundary crossing.
    const values = new values_service_1.MetafieldValuesService({
        knex,
        resource,
        fields,
        namespaces,
        getMaxDefinitions: wiring.maxDefinitions,
        tracking,
        onValuesWritten: wiring.onValuesWritten,
    });
    // Built after the values, which is what a binding routes into. Making a definition is not part
    // of binding to one, so it has no handle on the definitions.
    const bindings = new bindings_service_1.MetafieldBindingsService({
        knex,
        resource,
        fields,
        values,
        internal: wiring.internal,
    });
    return { namespaces, fields, definitions, values, bindings };
}
