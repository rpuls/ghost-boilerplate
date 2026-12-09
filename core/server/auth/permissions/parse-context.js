"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = parseContext;
/**
 * Parse Context
 *
 * Utility function, to expand strings out into objects.
 */
function parseContext(rawContext) {
    // Strings carry no fields, so reading one off 'internal' is undefined
    const context = rawContext;
    const parsed = {
        internal: false,
        user: null,
        api_key: null,
        integration: null,
        member: null,
        principal: null,
        public: true,
    };
    if (context && (rawContext === 'internal' || context.internal)) {
        parsed.internal = true;
        parsed.public = false;
    }
    if (context && context.user) {
        parsed.user = context.user;
        parsed.public = false;
    }
    if (context && context.api_key) {
        parsed.api_key = context.api_key;
        parsed.integration = context.integration;
        parsed.public = context.api_key.type === 'content';
    }
    if (context && context.member) {
        parsed.member = context.member;
    }
    if (context && context.principal) {
        const principal = context.principal;
        parsed.principal = principal;
        // Only an anonymous request or a content key is public
        const isPublic = principal.kind === 'anonymous' ||
            (principal.kind === 'integration' && principal.method === 'content_api_key');
        if (!isPublic) {
            parsed.public = false;
        }
    }
    return parsed;
}
