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

        // 2. Endpoint Alternatif (Games API)
        // Kadang API games.roblox.com nggak punya proteksi WAF seketat develop.roblox.com
        const targetUrl = `https://games.roblox.com/v1/games/${universeId}/settings`;

        let headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://www.roblox.com',
            'Referer': `https://www.roblox.com/games/${placeId}/`
        };

        // 3. Payload Kitab Suci (Kita coba format langsung)
        const payload = { 
            IsThirdPartyAssetAllowed: true 
        };

        // 4. Ambil CSRF Token
        let csrfToken = "";
        try {
            const getRes = await axios.get(targetUrl, { headers, validateStatus: (s) => s === 403 || s === 200 });
            if (getRes.headers['x-csrf-token']) csrfToken = getRes.headers['x-csrf-token'];
        } catch (e) {}

        if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

        // 5. Tembak! (PATCH)
        let response = await axios.patch(targetUrl, payload, { 
            headers: headers, 
            validateStatus: (s) => s < 500 
        });

        // 6. Cek Hasil
        if (response.status === 200 || response.status === 204) {
            const cek = await axios.get(targetUrl, { headers });
            // Cek status
            const isAktif = cek.data.IsThirdPartyAssetAllowed || cek.data.isThirdPartyAssetAllowed;
            
            if (isAktif) {
                return res.json({ success: true, message: `🔥 ENDPOINT GAMES TEMBUS!`, statusSekarang: "✅ NYALA (True)" });
            } else {
                return res.status(400).json({ 
                    success: false, 
                    message: "Endpoint games jalan, tapi status False (Roblox ngeyel).", 
                    statusSekarang: "❌ MATI (False)" 
                });
            }
        } else {
            return res.status(400).json({ 
                success: false, 
                message: `Status: ${response.status}`, 
                details: response.data,
                statusSekarang: "❌ MATI (False)" 
            });
        }

    } catch (error) {
        res.status(500).json({ 
            error: 'Endpoint Games Gagal.', 
            details: error.response?.data || error.message 
        });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
