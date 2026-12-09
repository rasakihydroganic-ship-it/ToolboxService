const express = require('express');
const axios = require('axios');
const path = require('path');
const dns = require('dns');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// TRIK 1: PAKSA DNS LEWAT CLOUDFLARE (1.1.1.1)
// Ini bikin routing kita nggak lewat jalur Data Center biasa
dns.setServers(['1.1.1.1', '8.8.8.8']);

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

        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        // 2. Header Brutality (Niru Browser Beneran)
        let headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${universeId}/configure`,
            'Accept': 'application/json, text/plain, */*',
            'Accept-Language': 'en-US,en;q=0.9',
            'Sec-Ch-Ua': '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
            'Sec-Ch-Ua-Mobile': '?0',
            'Sec-Ch-Ua-Platform': '"Windows"',
            'Sec-Fetch-Dest': 'empty',
            'Sec-Fetch-Mode': 'cors',
            'Sec-Fetch-Site': 'same-site'
        };

        // 3. Ambil CSRF Token
        let csrfToken = "";
        try {
            const getRes = await axios.get(configUrl, { headers, validateStatus: (s) => s === 403 || s === 200 });
            if (getRes.headers['x-csrf-token']) csrfToken = getRes.headers['x-csrf-token'];
        } catch (e) {}

        if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

        // 4. Payload Resmi (Nested Permissions)
        const payload = {
            permissions: {
                IsThirdPartyAssetAllowed: true
            }
        };

        // 5. TEMBAK!
        let response = await axios.patch(configUrl, payload, { headers, validateStatus: (s) => s < 500 });

        if (response.status === 200) {
            const cek = await axios.get(configUrl, { headers });
            const isAktif = cek.data.permissions?.IsThirdPartyAssetAllowed || cek.data.IsThirdPartyAssetAllowed;

            if (isAktif) {
                return res.json({ 
                    success: true, 
                    message: `🔥 BUKTI! ORANG BISA NEMBUS!`, 
                    statusSekarang: "✅ NYALA (True)" 
                });
            } else {
                return res.status(400).json({ 
                    success: false, 
                    message: "Format jalan, tapi status False.", 
                    statusSekarang: "❌ MATI (False)" 
                });
            }
        } else {
            return res.status(400).json({ 
                success: false, 
                message: `Ditolak. Status: ${response.status}`, 
                detailError: response.data,
                statusSekarang: "❌ MATI (False)" 
            });
        }

    } catch (error) {
        res.status(500).json({ 
            error: 'Terjadi kesalahan pada server.', 
            details: error.response?.data || error.message 
        });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
