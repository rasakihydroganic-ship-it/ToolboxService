const express = require('express');
const axios = require('axios');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// DAFTAR USER-AGENT (Bikin WAF Bingung)
const userAgents = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:123.0) Gecko/20100101 Firefox/123.0',
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3 Mobile/15E148 Safari/604.1'
];

// DAFTAR PAYLOAD (Format Paling Gila)
const payloads = [
    { settings: { permissions: { IsThirdPartyAssetAllowed: true } } },
    { permissions: { IsThirdPartyAssetAllowed: true } },
    { IsThirdPartyAssetAllowed: true },
    { settings: { permissions: { isThirdPartyAssetAllowed: true } } },
    { permissions: { isThirdPartyAssetAllowed: true } },
    { universeConfiguration: { isThirdPartyAssetAllowed: true } },
    { data: { IsThirdPartyAssetAllowed: true } },
    [{ op: "replace", path: "/settings/permissions/IsThirdPartyAssetAllowed", value: true }],
    [{ op: "add", path: "/permissions/IsThirdPartyAssetAllowed", value: true }],
    { permissions: { IsThirdPartyAssetAllowed: true, IsThirdPartyPurchaseAllowed: true } }
];

app.post('/api/custom-bypass', async (req, res) => {
    const { cookie, placeId } = req.body;

    if (!cookie || !placeId) {
        return res.status(400).json({ error: 'Cookie dan Place ID wajib diisi.' });
    }

    try {
        // 1. Dapatkan Universe ID
        let universeId = placeId;
        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        universeId = uniRes.data.universeId;

        // 2. Daftar Endpoint (Kita tembak semua!)
        const endpoints = [
            `https://develop.roblox.com/v2/universes/${universeId}/configuration`,
            `https://apis.roblox.com/universes/v1/universes/${universeId}/configuration`,
            `https://develop.roblox.com/v1/universes/${universeId}/configuration`
        ];

        let success = false;
        let lastErr = "";
        let logs = [];

        // 3. MULAI PERANG! (Looping Tanpa Ampun)
        for (let uaIndex = 0; uaIndex < userAgents.length; uaIndex++) {
            const currentUA = userAgents[uaIndex];
            
            for (let epIndex = 0; epIndex < endpoints.length; epIndex++) {
                const configUrl = endpoints[epIndex];
                
                let headers = {
                    'Cookie': `.ROBLOSECURITY=${cookie}`,
                    'Content-Type': 'application/json',
                    'User-Agent': currentUA,
                    'Origin': 'https://create.roblox.com',
                    'Referer': `https://create.roblox.com/dashboard/creations/experiences/${universeId}/configure`,
                    'Accept': 'application/json, text/plain, */*'
                };

                // Ambil CSRF Token baru di setiap ganti UA
                let csrfToken = "";
                try {
                    const getRes = await axios.get(configUrl, { headers, validateStatus: (s) => s === 403 || s === 200 });
                    if (getRes.headers['x-csrf-token']) csrfToken = getRes.headers['x-csrf-token'];
                } catch (e) {}

                if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

                for (let pIndex = 0; pIndex < payloads.length; pIndex++) {
                    const payload = payloads[pIndex];
                    logs.push(`UA #${uaIndex+1} | EP #${epIndex+1} | PL #${pIndex+1}`);
                    
                    try {
                        let response = await axios.patch(configUrl, payload, { headers, validateStatus: (s) => s < 500 });
                        
                        if (response.status === 200) {
                            // Cek statusnya
                            const cek = await axios.get(configUrl, { headers });
                            const data = cek.data;
                            
                            const isAktif = data.settings?.permissions?.IsThirdPartyAssetAllowed || 
                                            data.permissions?.IsThirdPartyAssetAllowed || 
                                            data.IsThirdPartyAssetAllowed ||
                                            data.isThirdPartyAssetAllowed;
                            
                            if (isAktif) {
                                success = true;
                                break;
                            } else {
                                lastErr = `Payload ${pIndex+1} 200 OK, tapi False.`;
                            }
                        } else {
                            lastErr = `Payload ${pIndex+1} Error ${response.status}`;
                        }
                    } catch (err) {
                        lastErr = `Payload ${pIndex+1} Exception: ${err.message}`;
                    }
                }
                if (success) break;
            }
            if (success) break;
        }

        if (success) {
            return res.json({ success: true, message: `🔥 BENTENG ROBLOX HANCUR!`, statusSekarang: "✅ NYALA (True)" });
        } else {
            return res.status(400).json({ 
                success: false, 
                message: `Gagal Total di Semua Sektor. Terakhir: ${lastErr}`, 
                logs: logs.slice(-5), // Tampilkan 5 percobaan terakhir
                statusSekarang: "❌ MATI (False)" 
            });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

// PORT DISESUAIKAN SAMA RAILWAY LU
const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
