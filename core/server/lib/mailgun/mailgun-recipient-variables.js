"use strict";
/**
 * @module
 * Helpers to turn Ghost's `%%{id}%%` replacement tokens into Mailgun `recipient-variables`.
 *
 * Mailgun's substitution is a plain string replace with no HTML awareness, and every part of the
 * message reads the same variables. Values a member controls therefore get a second, HTML-escaped
 * variable (`<id>_html`) that only the html body points at; the plaintext body and the subject use
 * the unescaped value. Trusted server-generated values (urls, uuids, hmacs) get no escaped copy, so
 * their URLs don't end up entity-encoded inside hrefs.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.getHtmlEscapedIds = getHtmlEscapedIds;
exports.createRecipientVariables = createRecipientVariables;
exports.replaceTokensWithRecipientVariables = replaceTokensWithRecipientVariables;
const handlebars_1 = require("handlebars");
/** The ids that get an `_html` copy: those of the definitions that are not trusted */
function getHtmlEscapedIds(replacementDefinitions) {
    return new Set(replacementDefinitions.filter((def) => !def.trusted).map((def) => def.id));
}
/** One recipient's variables; pass result from `getHtmlEscapedIds` */
function createRecipientVariables(replacements, htmlEscapedIds) {
    const variables = {};
    for (const { id, value } of replacements) {
        variables[id] = value;
        if (htmlEscapedIds.has(id)) {
            variables[`${id}_html`] = typeof value === 'string' ? (0, handlebars_1.escapeExpression)(value) : value;
        }
    }
    return variables;
}
/** Replaces each token in one part of the message with the Mailgun variable that part should use */
function replaceTokensWithRecipientVariables(content, replacementDefinitions, format) {
    const isHtml = format === 'html';
    for (const def of replacementDefinitions) {
        const useHtmlVariant = isHtml && !def.trusted;
        content = content.replace(def.token, `%recipient.${def.id}${useHtmlVariant ? '_html' : ''}%`);
    }
    return content;
}
