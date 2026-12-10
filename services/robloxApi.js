const axios = require('axios');
const FormData = require('form-data');
const logger = require('../utils/logger');

async function getUniverseId(placeId) {
    const res = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
    return res.data.universeId;
}

async function getConfig(url, headers) {
    const res = await axios.get(url, { headers });
    return res.data;
}

async function sendMultipartPatch(url, headers) {
    // Bikin payload multipart
    const form = new FormData();
    form.append('permissions[IsThirdPartyAssetAllowed]', 'true');
    form.append('IsThirdPartyAssetAllowed', 'true');

    // Gabungin header dari config
    const reqHeaders = {
        ...headers,
        ...form.getHeaders()
    };

    logger.log('INFO', `Mengirim Multipart PATCH ke ${url}`);
    
    try {
        const response = await axios.patch(url, form, { 
            headers: reqHeaders, 
            validateStatus: (s) => s < 500 
        });
        return response;
    } catch (error) {
        return { status: error.response?.status || 500, data: error.response?.data };
    }
}

module.exports = { getUniverseId, getConfig, sendMultipartPatch };
