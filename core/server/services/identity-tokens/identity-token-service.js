"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IdentityTokenService = void 0;
const jsonwebtoken_1 = require("jsonwebtoken");
class IdentityTokenService {
    signingKeys;
    issuer;
    constructor(signingKeys, issuer) {
        this.signingKeys = signingKeys;
        this.issuer = issuer;
    }
    async getTokenForUser(email, role, audience) {
        const claims = {
            sub: email,
        };
        if (typeof role === 'string') {
            claims.role = role;
        }
        if (typeof audience === 'string') {
            claims.aud = audience;
        }
        const { privateKey, kid, legacy } = await this.signingKeys.getSigningKey();
        const token = (0, jsonwebtoken_1.sign)(claims, privateKey, {
            issuer: this.issuer,
            expiresIn: '5m',
            algorithm: 'RS256',
            allowInsecureKeySizes: legacy,
            keyid: kid,
        });
        return token;
    }
}
exports.IdentityTokenService = IdentityTokenService;
