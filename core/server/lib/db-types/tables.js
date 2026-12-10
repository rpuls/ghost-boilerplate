"use strict";
// The types of a table's rows, derived from the table's definition in `schema.ts`, so a service
// that queries a table doesn't restate its columns. A column that is renamed or removed then
// fails to compile where a write names it, and so does a write of a value the column no longer
// lists.
Object.defineProperty(exports, "__esModule", { value: true });
