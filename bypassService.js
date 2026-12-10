const robloxAPI = require('./robloxAPI');
const csrfManager = require('./csrfManager');
const headersConfig = require('../config/headers');
const responseFormatter = require('../utils/responseFormatter');
const logger = require('../utils/logger');

async function execute(cookie, placeId) {
    let logs = [];
    try {
        const universeId = await robloxAPI.getUniverseId(placeId);
        logs.push(`[INFO] Universe ID: ${universeId}`);
        logger.log('INFO', `Universe ID didapat: ${universeId}`);

        let headers = headersConfig.getSpoofedHeaders(cookie, universeId, placeId);
        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        // 1. Ambil CSRF Token
        const csrfToken = await csrfManager.getToken(configUrl, headers);
        if (csrfToken) {
            headers['X-CSRF-TOKEN'] = csrfToken;
            logs.push(`[✓] Token didapat: ${csrfToken.substring(0, 8)}...`);
        }

        // 2. TRIK MULTIPART FORM-DATA
        logs.push(`[COBA] Menembak dengan Multipart Form-Data + IP Spoofing...`);
        
        const result = await robloxAPI.sendMultipartPatch(configUrl, headers);

        if (result.status === 200) {
            logs.push(`[✓] PATCH 200 OK.`);
            
            // 3. Verifikasi
            const verifyData = await robloxAPI.getConfig(configUrl, headers);
            const isAktif = verifyData.permissions?.IsThirdPartyAssetAllowed || verifyData.IsThirdPartyAssetAllowed;
            
            if (isAktif) {
                return responseFormatter.success(`🔥 NYALA (True)`, "✅ NYALA (True)", logs);
            } else {
                return responseFormatter.failed(`200 OK tapi False (PHP Roblox).`, "❌ MATI (False)", logs);
            }
        } else {
            return responseFormatter.failed(`Gagal. Status: ${result.status}`, "❌ MATI (False)", logs);
        }

    } catch (error) {
        return responseFormatter.failed(`Error Bypass: ${error.message}`, "❌ ERROR", logs);
    }
}

module.exports = { execute };
