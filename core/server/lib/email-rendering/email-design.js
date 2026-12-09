"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getEmailDesign = void 0;
const color_utils_1 = require("@tryghost/color-utils");
const DEFAULT_ACCENT_COLOR = '#15212A';
const DEFAULT_DIVIDER_COLOR = '#e0e7eb';
const VALID_HEX_REGEX = /^#([0-9a-f]{3}){1,2}$/i;
const isValidHexColor = (value) => typeof value === 'string' && VALID_HEX_REGEX.test(value);
const getHexColor = (value, fallback) => isValidHexColor(value) ? value : fallback;
const isDark = (color) => (0, color_utils_1.textColorForBackgroundColor)(color).hex().toLowerCase() === '#ffffff';
const getEmailDesign = (settings) => {
    const accentColor = getHexColor(settings.accentColor, DEFAULT_ACCENT_COLOR);
    const accentContrastColor = (0, color_utils_1.textColorForBackgroundColor)(accentColor).hex();
    const backgroundColor = getHexColor(settings.backgroundColor, '#ffffff');
    const buttonCorners = typeof settings.buttonCorners === 'string' ? settings.buttonCorners : null;
    let buttonBorderRadius;
    switch (buttonCorners) {
        case 'square':
            buttonBorderRadius = '0';
            break;
        case 'pill':
            buttonBorderRadius = '9999px';
            break;
        default:
            buttonBorderRadius = '6px';
            break;
    }
    let buttonColor;
    switch (settings.buttonColor) {
        case 'accent':
            buttonColor = accentColor;
            break;
        case null:
            buttonColor = (0, color_utils_1.textColorForBackgroundColor)(backgroundColor).hex();
            break;
        default:
            buttonColor = getHexColor(settings.buttonColor, accentColor);
            break;
    }
    let dividerColor;
    if (settings.dividerColor === 'accent') {
        dividerColor = accentColor;
    }
    else {
        dividerColor = getHexColor(settings.dividerColor, DEFAULT_DIVIDER_COLOR);
    }
    let headerBackgroundColor;
    if (settings.headerBackgroundColor === 'accent') {
        headerBackgroundColor = accentColor;
    }
    else if (isValidHexColor(settings.headerBackgroundColor)) {
        headerBackgroundColor = settings.headerBackgroundColor;
    }
    else {
        headerBackgroundColor = null;
    }
    const imageCorners = typeof settings.imageCorners === 'string' ? settings.imageCorners : null;
    let linkColor;
    switch (settings.linkColor) {
        case 'accent':
            linkColor = accentColor;
            break;
        case null:
            linkColor = (0, color_utils_1.textColorForBackgroundColor)(backgroundColor).hex();
            break;
        default:
            linkColor = getHexColor(settings.linkColor, accentColor);
            break;
    }
    let postTitleColor;
    if (settings.postTitleColor === 'accent') {
        postTitleColor = accentColor;
    }
    else if (isValidHexColor(settings.postTitleColor)) {
        postTitleColor = settings.postTitleColor;
    }
    else {
        const postTitleBackgroundColor = headerBackgroundColor || backgroundColor;
        postTitleColor = (0, color_utils_1.textColorForBackgroundColor)(postTitleBackgroundColor).hex();
    }
    let sectionTitleColor;
    if (settings.sectionTitleColor === 'accent') {
        sectionTitleColor = accentColor;
    }
    else if (isValidHexColor(settings.sectionTitleColor)) {
        sectionTitleColor = settings.sectionTitleColor;
    }
    else {
        sectionTitleColor = null;
    }
    let titleWeight;
    switch (settings.titleFontWeight) {
        case 'normal':
            titleWeight = 400;
            break;
        case 'medium':
            titleWeight = 500;
            break;
        case 'semibold':
            titleWeight = 600;
            break;
        default:
            titleWeight = 700;
            break;
    }
    return {
        accentColor,
        accentContrastColor,
        backgroundColor,
        backgroundIsDark: isDark(backgroundColor),
        buttonBorderRadius,
        buttonColor,
        buttonCorners,
        buttonStyle: typeof settings.buttonStyle === 'string' ? settings.buttonStyle : null,
        buttonTextColor: (0, color_utils_1.textColorForBackgroundColor)(buttonColor).hex(),
        dividerColor,
        hasOutlineButtons: settings.buttonStyle === 'outline',
        hasRoundedImageCorners: imageCorners === 'rounded',
        headerBackgroundColor,
        headerBackgroundIsDark: isDark(headerBackgroundColor || backgroundColor),
        imageCorners,
        linkColor,
        linkStyle: typeof settings.linkStyle === 'string' ? settings.linkStyle : 'underline',
        postTitleColor,
        sectionTitleColor,
        textColor: (0, color_utils_1.textColorForBackgroundColor)(backgroundColor).hex(),
        // Some consumers want the weight as is (`titleFontWeight`) where others want it as a stringified number (`titleWeight`).
        titleFontWeight: typeof settings.titleFontWeight === 'string' ? settings.titleFontWeight : null,
        titleStrongWeight: String(titleWeight < 700 ? 700 : 800),
        titleWeight: String(titleWeight),
    };
};
exports.getEmailDesign = getEmailDesign;
