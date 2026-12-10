function getSpoofedHeaders(cookie, universeId, placeId) {
    return {
        'Cookie': `.ROBLOSECURITY=${cookie}`,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Origin': 'https://create.roblox.com',
        'Referer': `https://create.roblox.com/dashboard/creations/experiences/${placeId}/configure`,
        
        // TRIK BARU: SPOOF IP INTERNAL ROBLOX
        'X-Forwarded-For': '127.0.0.1',
        'X-Real-IP': '127.0.0.1',
        'True-Client-IP': '10.0.0.1',
        'CF-Connecting-IP': '127.0.0.1'
    };
}

module.exports = { getSpoofedHeaders };
