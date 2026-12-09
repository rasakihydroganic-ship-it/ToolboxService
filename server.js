const express = require('express');
const axios = require('axios');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ENDPOINT BARU: /api/custom-bypass
app.post('/api/custom-bypass', async (req, res) => {
    const { cookie, placeId } = req.body;

    if (!cookie || !placeId) {
        return res.status(400).json({ error: 'Cookie dan Place ID wajib diisi.' });
    }

    try {
        // 1. Dapatkan Universe ID (pakai endpoint alternatif yang jarang di-blok)
        let universeId;
        try {
            const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
            universeId = uniRes.data.universeId;
        } catch (err) {
            return res.status(400).json({ error: 'Place ID tidak valid.' });
        }

        // 2. ENDPOINT CUSTOM (Kita pakai endpoint v1 yang lebih longgar)
        const customUrl = `https://develop.roblox.com/v1/universes/${universeId}/configuration`;

        // 3. HEADERS SUPER SPOOFING (Niru Browser asli 100%)
        const headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${universeId}/configure`,
            'Accept': 'application/json, text/plain, */*',
            'Accept-Language': 'en-US,en;q=0.9',
            'Sec-Fetch-Dest': 'empty',
            'Sec-Fetch-Mode': 'cors',
            'Sec-Fetch-Site': 'same-site',
            'X-Requested-With': 'XMLHttpRequest'
        };

        // 4. Payload (Format V1 - biasanya lebih gampang nerima)
        const payload = {
            "isThirdPartyAssetAllowed": true
        };

        // 5. Ambil CSRF Token (Tembak GET dulu)
        let csrfToken = "";
        try {
            const getRes = await axios.get(`https://develop.roblox.com/v1/universes/${universeId}/configuration`, {
                headers: headers,
                validateStatus: (status) => status === 403
            });
            if (getRes.headers['x-csrf-token']) {
                csrfToken = getRes.headers['x-csrf-token'];
            }
        } catch (e) {}

        if (csrfToken) {
            headers['X-CSRF-TOKEN'] = csrfToken;
        }

        // 6. TEMBAK!
        const response = await axios.patch(customUrl, payload, {
            headers: headers,
            validateStatus: (status) => status < 500
        });

        if (response.status === 200) {
            // Cek hasil beneran
            const cek = await axios.get(`https://develop.roblox.com/v1/universes/${universeId}/configuration`, { headers });
            const isAktif = cek.data.isThirdPartyAssetAllowed || cek.data.IsThirdPartyAssetAllowed;
            
            if (isAktif) {
                return res.json({ 
                    success: true, 
                    message: `🔥 CUSTOM ENDPOINT BERHASIL!`, 
                    statusSekarang: "✅ NYALA (True)" 
                });
            } else {
                return res.status(400).json({ 
                    success: false, 
                    message: "Endpoint custom jalan, tapi Roblox nolak (False).", 
                    statusSekarang: "❌ MATI (False)" 
                });
            }
        } else {
            throw new Error(`Status ${response.status}: ${JSON.stringify(response.data)}`);
        }

    } catch (error) {
        res.status(500).json({ 
            error: 'Custom Endpoint Gagal.', 
            details: error.response?.data || error.message 
        });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
