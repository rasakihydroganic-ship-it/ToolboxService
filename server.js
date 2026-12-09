const express = require('express');
const axios = require('axios');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/custom-bypass', async (req, res) => {
    const { cookie, placeId } = req.body;

    if (!cookie || !placeId) {
        return res.status(400).json({ error: 'Cookie dan Place ID wajib diisi.' });
    }

    try {
        // 1. Dapatkan Universe ID
        let universeId;
        try {
            const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
            universeId = uniRes.data.universeId;
        } catch (err) {
            return res.status(400).json({ error: 'Place ID tidak valid.' });
        }

        // 2. ENDPOINT LAMA (V1) - Biasanya WAF-nya lebih longgar
        const configUrl = `https://develop.roblox.com/v1/universes/${universeId}/configuration`;

        // 3. HEADER ROKET (Spoof IP + Browser)
        let headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${universeId}/configure`,
            // TRIK SPOOF IP (Biar Roblox ngira request dari internal mereka)
            'X-Forwarded-For': '127.0.0.1',
            'X-Real-IP': '127.0.0.1'
        };

        // 4. Payload format V1 (Flat, kadang V1 nggak butuh nested)
        const payload = {
            "isThirdPartyAssetAllowed": true
        };

        // 5. Ambil CSRF Token
        let csrfToken = "";
        try {
            const getRes = await axios.get(configUrl, {
                headers: headers,
                validateStatus: (status) => status === 403 || status === 200
            });
            csrfToken = getRes.headers['x-csrf-token'];
        } catch (e) {}

        if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

        // 6. TEMBAK ROKET (Coba PATCH dulu, kalau gagal POST)
        let response;
        try {
            response = await axios.patch(configUrl, payload, { headers, validateStatus: (s) => s < 500 });
        } catch (err) {
            response = await axios.post(configUrl, payload, { headers, validateStatus: (s) => s < 500 });
        }

        // 7. Cek Hasil
        if (response.status === 200 || response.status === 204) {
            const cek = await axios.get(configUrl, { headers });
            // Cek di root atau nested
            const isAktif = cek.data.isThirdPartyAssetAllowed || cek.data.IsThirdPartyAssetAllowed || cek.data.permissions?.IsThirdPartyAssetAllowed;
            
            if (isAktif) {
                return res.json({ success: true, message: `🔥 ROKET BERHASIL! BENTENG ROBLOX HANCUR!`, statusSekarang: "✅ NYALA (True)" });
            } else {
                return res.status(400).json({ success: false, message: "Endpoint jalan, tapi Roblox bohong (False).", statusSekarang: "❌ MATI (False)" });
            }
        }
        
        throw new Error(`Roblox nolak. Status: ${response.status}`);

    } catch (error) {
        res.status(500).json({ 
            error: 'Roket kita ditembak jatuh WAF Roblox.', 
            details: error.response?.data || error.message 
        });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
