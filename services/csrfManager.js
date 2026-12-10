const axios = require('axios');

async function getToken(url, headers) {
    try {
        const probe = await axios.patch(url, {}, { 
            headers, 
            validateStatus: (s) => s === 403 || s === 200 
        });
        return probe.headers['x-csrf-token'] || "";
    } catch (e) {
        return "";
    }
}

module.exports = { getToken };
