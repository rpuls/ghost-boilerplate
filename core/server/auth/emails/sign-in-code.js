"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.geolocateWithGeojs = void 0;
exports.getDeviceDetails = getDeviceDetails;
exports.createSignInCodeEmail = createSignInCodeEmail;
const node_net_1 = require("node:net");
const ua_parser_js_1 = __importDefault(require("ua-parser-js"));
const geolocation_1 = require("../../lib/geolocation");
const signin_1 = __importDefault(require("./signin"));
/** City, region and country from geojs.io; a failed lookup reads as `Unknown` */
const geolocateWithGeojs = async (ip) => {
    try {
        const location = await (0, geolocation_1.lookupGeolocation)(ip);
        const parts = [location?.city, location?.region, location?.country].filter(Boolean);
        return parts.length > 0 ? parts.join(', ').trim() : 'Unknown';
    }
    catch {
        return 'Unknown';
    }
};
exports.geolocateWithGeojs = geolocateWithGeojs;
const formatTime = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    timeZoneName: 'short',
}).format;
async function getDeviceDetails(userAgent, ip, geolocate) {
    const parser = new ua_parser_js_1.default();
    parser.setUA(userAgent ?? undefined);
    const result = parser.getResult();
    const device = [result.browser?.name || '', result.os?.name || ''].filter(Boolean).join(', ');
    return {
        device,
        location: ip && (0, node_net_1.isIP)(ip) ? await geolocate(ip) : 'Unknown',
        time: formatTime(new Date()),
    };
}
/** Emails a staff sign-in verification code, for either auth engine */
function createSignInCodeEmail(deps) {
    const geolocate = deps.geolocate ?? exports.geolocateWithGeojs;
    return async function sendSignInCode({ email, code, userAgent, ipAddress, isEmailMfaRequired, }) {
        const siteUrl = deps.getSiteUrl();
        const siteDomain = siteUrl.match(/^https?:\/\/([^/:?#]+)(?:[/:?#]|$)/i)?.[1];
        const html = (0, signin_1.default)({
            t: deps.t,
            siteTitle: deps.getSiteTitle(),
            email,
            siteDomain,
            siteUrl,
            siteLogo: deps.getSiteLogo(),
            token: code,
            deviceDetails: await getDeviceDetails(userAgent, ipAddress, geolocate),
            is2FARequired: isEmailMfaRequired,
        });
        await deps.mailer.send({
            to: email,
            subject: `${code} is your Ghost sign in verification code`,
            html,
        });
    };
}
