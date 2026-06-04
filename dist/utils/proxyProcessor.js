"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractProxyUrls = extractProxyUrls;
exports.getProxyType = getProxyType;
exports.normalizeProxyUrl = normalizeProxyUrl;
exports.cleanSourceText = cleanSourceText;
exports.generateContentHash = generateContentHash;
exports.formatProxiesAsHyperlinks = formatProxiesAsHyperlinks;
exports.buildFinalMessage = buildFinalMessage;
exports.buildFinalMessageProfessional = buildFinalMessageProfessional;
const crypto = __importStar(require("crypto"));
/**
 * Extracts all proxy URLs from text using comprehensive regex patterns
 * Supports standard protocols and Telegram proxy links
 */
function extractProxyUrls(text) {
    if (!text)
        return [];
    const proxyPatterns = [
        // Standard proxy protocols
        /vless:\/\/[^\s]+/gi,
        /vmess:\/\/[^\s]+/gi,
        /ss:\/\/[^\s]+/gi,
        /trojan:\/\/[^\s]+/gi,
        /mtproto:\/\/[^\s]+/gi,
        // Telegram proxy links
        /https:\/\/t\.me\/proxy\?[^\s]+/gi,
        /tg:\/\/proxy\?[^\s]+/gi,
    ];
    const proxies = [];
    for (const pattern of proxyPatterns) {
        const matches = text.match(pattern);
        if (matches) {
            proxies.push(...matches);
        }
    }
    console.log(`🔍 Extracted ${proxies.length} proxy URLs using all patterns`);
    return proxies;
}
/**
 * Determines proxy type from URL
 */
function getProxyType(url) {
    const lower = url.toLowerCase();
    if (lower.startsWith('vless://'))
        return 'vless';
    if (lower.startsWith('vmess://'))
        return 'vmess';
    if (lower.startsWith('ss://'))
        return 'ss';
    if (lower.startsWith('mtproto://'))
        return 'mtproto';
    if (lower.startsWith('trojan://'))
        return 'trojan';
    if (lower.includes('t.me/proxy') || lower.startsWith('tg://proxy'))
        return 'telegram';
    return 'other';
}
/**
 * Normalizes VMESS URL by decoding, removing display name, sorting keys, and re-encoding
 */
function normalizeVmessUrl(url) {
    try {
        // Extract base64 part after vmess://
        const base64Part = url.replace(/^vmess:\/\//i, '');
        // Decode base64
        const decoded = Buffer.from(base64Part, 'base64').toString('utf-8');
        const config = JSON.parse(decoded);
        // Remove the display name field (ps)
        delete config.ps;
        // Sort keys alphabetically for consistent fingerprinting
        const sortedKeys = Object.keys(config).sort();
        const sortedConfig = {};
        for (const key of sortedKeys) {
            sortedConfig[key] = config[key];
        }
        // Re-encode to base64
        const normalizedJson = JSON.stringify(sortedConfig);
        const normalizedBase64 = Buffer.from(normalizedJson).toString('base64');
        return `vmess://${normalizedBase64}`;
    }
    catch (error) {
        console.error('Error normalizing VMESS URL:', error);
        // Fallback to simple normalization
        return url.split('#')[0].toLowerCase();
    }
}
/**
 * Normalizes standard proxy URLs by removing remarks and lowercasing
 * Handles Telegram proxy links (both https:// and tg:// formats) with proper parameter sorting
 */
function normalizeStandardUrl(url) {
    const lowerUrl = url.toLowerCase();
    // Check if this is a Telegram proxy link
    const isTelegramProxy = lowerUrl.includes('t.me/proxy') || lowerUrl.startsWith('tg://proxy');
    if (isTelegramProxy) {
        try {
            console.log(`🔄 Normalizing Telegram proxy: ${url.substring(0, 60)}...`);
            // Convert tg:// to https:// for proper URL parsing
            let parseableUrl = url;
            if (lowerUrl.startsWith('tg://proxy')) {
                parseableUrl = url.replace(/^tg:\/\/proxy/i, 'https://t.me/proxy');
                console.log(`   Converted tg:// to https:// format`);
            }
            // Parse URL to extract query parameters
            const urlObj = new URL(parseableUrl);
            // Extract all query parameters
            const params = Array.from(urlObj.searchParams.entries());
            if (params.length === 0) {
                console.warn(`   ⚠️ No query parameters found in Telegram proxy URL`);
                return url.split('#')[0].toLowerCase();
            }
            // Sort parameters alphabetically by key for consistent fingerprinting
            const sortedParams = params
                .sort((a, b) => a[0].localeCompare(b[0]))
                .map(([key, value]) => `${key}=${value}`)
                .join('&');
            // Create normalized format: telegram_proxy?key1=val1&key2=val2...
            const normalized = `telegram_proxy?${sortedParams}`.toLowerCase();
            console.log(`   ✅ Normalized to: ${normalized.substring(0, 80)}...`);
            return normalized;
        }
        catch (error) {
            console.error(`   ❌ Error normalizing Telegram proxy URL:`, error);
            console.error(`   Original URL: ${url}`);
            // Fallback: just lowercase and remove fragment
            const fallback = url.split('#')[0].toLowerCase().trim();
            console.log(`   Using fallback normalization: ${fallback.substring(0, 60)}...`);
            return fallback;
        }
    }
    // For standard proxies (vless, vmess, ss, trojan, etc.)
    // Remove everything after # (remarks/channel tags)
    const withoutRemarks = url.split('#')[0];
    // Lowercase for consistency and trim whitespace
    return withoutRemarks.toLowerCase().trim();
}
/**
 * Main normalization function that creates a unique fingerprint for each proxy
 */
function normalizeProxyUrl(url) {
    try {
        const type = getProxyType(url);
        console.log(`🔑 Normalizing proxy - Type: ${type}, URL: ${url.substring(0, 60)}...`);
        let normalized;
        if (type === 'vmess') {
            normalized = normalizeVmessUrl(url);
        }
        else {
            normalized = normalizeStandardUrl(url);
        }
        // Validate that we have a non-empty normalized string
        if (!normalized || normalized.trim().length === 0) {
            throw new Error('Normalization resulted in empty string');
        }
        // Create SHA256 hash of normalized URL for consistent fingerprinting
        const fingerprint = crypto
            .createHash('sha256')
            .update(normalized)
            .digest('hex');
        console.log(`   Fingerprint: ${fingerprint.substring(0, 20)}...`);
        return {
            normalized: fingerprint,
            type
        };
    }
    catch (error) {
        console.error('❌ CRITICAL Error in normalizeProxyUrl:', error);
        console.error('   Original URL:', url);
        // Re-throw to allow caller to handle
        throw new Error(`Failed to normalize proxy URL: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
}
/**
 * Cleans text by removing source channel tags and links
 */
function cleanSourceText(text) {
    if (!text)
        return '';
    let cleaned = text;
    // Remove @username mentions
    cleaned = cleaned.replace(/@[a-zA-Z0-9_]+/g, '');
    // Remove t.me links
    cleaned = cleaned.replace(/https?:\/\/(t\.me|telegram\.me)\/[^\s]*/gi, '');
    // Remove multiple spaces and trim
    cleaned = cleaned.replace(/\s+/g, ' ').trim();
    return cleaned;
}
/**
 * Generates content hash for duplicate detection
 */
function generateContentHash(content, mediaFileId) {
    const hashInput = mediaFileId ? `${content}:${mediaFileId}` : content;
    return crypto
        .createHash('sha256')
        .update(hashInput)
        .digest('hex');
}
/**
 * Formats proxies as hyperlinks using the configured text
 */
function formatProxiesAsHyperlinks(proxies, hyperlinkText) {
    if (!proxies || proxies.length === 0)
        return '';
    const formattedLinks = proxies.map((proxy, index) => {
        return `[${hyperlinkText} ${index + 1}](${proxy})`;
    });
    return '\n\n' + formattedLinks.join('\n');
}
/**
 * Builds the complete message with cleaned text, proxies, and signature
 */
function buildFinalMessage(cleanedText, proxies, hyperlinkText, signatureText, signatureLink) {
    let message = cleanedText;
    // Add formatted proxy links
    if (proxies.length > 0) {
        message += formatProxiesAsHyperlinks(proxies, hyperlinkText);
    }
    // Add signature with link
    if (signatureText && signatureLink) {
        message += `\n\n${signatureText}\n[Join Channel](${signatureLink})`;
    }
    else if (signatureText) {
        message += `\n\n${signatureText}`;
    }
    return message;
}
/**
 * Builds professional formatted message with beautiful proxy grid layout
 * Output format matches professional movie channels
 */
function buildFinalMessageProfessional(cleanedText, proxies, hyperlinkText, signatureText, signatureLink) {
    let message = cleanedText;
    // Add beautiful proxy grid (3 per row with separator)
    if (proxies.length > 0) {
        message += '\n\n';
        message += '━━━━━━━━━━━━━━━━━━━━\n\n';
        // Create grid layout: [پروکسی 1](url) | [پروکسی 2](url) | [پروکسی 3](url)
        const proxyLinks = proxies.map((proxy, index) => {
            return `[${hyperlinkText} ${index + 1}](${proxy})`;
        });
        // Group proxies in rows of 3 with separator
        const rowSize = 3;
        for (let i = 0; i < proxyLinks.length; i += rowSize) {
            const row = proxyLinks.slice(i, i + rowSize);
            message += row.join(' | ') + '\n';
        }
        message += '\n━━━━━━━━━━━━━━━━━━━━';
    }
    // Add signature with link at the bottom
    if (signatureText && signatureLink) {
        message += `\n\n${signatureText}\n[📢 عضویت در کانال](${signatureLink})`;
    }
    else if (signatureText) {
        message += `\n\n${signatureText}`;
    }
    return message;
}
//# sourceMappingURL=proxyProcessor.js.map