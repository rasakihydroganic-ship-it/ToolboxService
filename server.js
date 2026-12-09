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

        // 2. ENDPOINT CACHE BYPASS (Kadang WAF nggak ngecek jalur ini)
        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration?updateMask=permissions.IsThirdPartyAssetAllowed&_=${Date.now()}`;

        // 3. HEADER MACINTOSH (Nyamar jadi Safari di Mac)
        let headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${universeId}/configure`,
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache'
        };

        // 4. Payload Resmi
        const payload = {
            permissions: {
                IsThirdPartyAssetAllowed: true
            }
        };

        // 5. Ambil CSRF Token (Pancingan)
        let csrfToken = "";
        try {
            const getRes = await axios.get(`https://develop.roblox.com/v2/universes/${universeId}/configuration`, {
                headers: headers,
                validateStatus: (status) => status === 403
            });
            csrfToken = getRes.headers['x-csrf-token'];
        } catch (e) {}

        if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

        // 6. TEMBAK PAKAI POST (Kadang PATCH diblokir, POST nggak)
        let response = await axios.post(configUrl, payload, {
            headers: headers,
            validateStatus: (status) => status < 500
        });

        // 7. Cek Hasil
        if (response.status === 200 || response.status === 204) {
            const cek = await axios.get(`https://develop.roblox.com/v2/universes/${universeId}/configuration`, { headers });
            const isAktif = cek.data.permissions?.IsThirdPartyAssetAllowed;
            
            if (isAktif) {
                return res.json({ success: true, message: `🔥 JACKPOT! WAF Roblox Tembus!`, statusSekarang: "✅ NYALA (True)" });
            }
        }
        
        throw new Error(`Roblox nolak. Status: ${response.status}`);

    } catch (error) {
        res.status(500).json({ 
            error: 'Roblox nolak kita.', 
            details: error.response?.data || error.message 
        });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
