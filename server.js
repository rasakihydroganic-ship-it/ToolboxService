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
        let universeId = placeId;
        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        universeId = uniRes.data.universeId;

        const url = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        let headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${universeId}/configure`
        };

        // 1. Tembak GET untuk cari token
        let csrfToken = "";
        try {
            const getRes = await axios.get(url, { 
                headers, 
                validateStatus: (s) => s === 403 || s === 200 
            });

            // Cek di Header
            csrfToken = getRes.headers['x-csrf-token'];

            // Kalau nggak ada, cek di Cookie
            if (!csrfToken && getRes.headers['set-cookie']) {
                const cookies = getRes.headers['set-cookie'];
                for (let c of cookies) {
                    if (c.includes('XSRF-TOKEN')) {
                        csrfToken = c.split('XSRF-TOKEN=')[1].split(';')[0];
                    }
                }
            }

            // Kalau nggak ada juga, cek di Body (kalau ada)
            if (!csrfToken && getRes.data && getRes.data.csrfToken) {
                csrfToken = getRes.data.csrfToken;
            }

        } catch (e) {}

        if (!csrfToken) {
            // Kalau masih nggak dapet token, kita coba tembak PATCH aja pake token asal-asalan
            // Kadang Roblox nge-refresh token otomatis kalau kita nembak PATCH
            csrfToken = "dummy_token_to_trigger_403"; 
        }

        headers['X-CSRF-TOKEN'] = csrfToken;

        const payload = {
            permissions: {
                IsThirdPartyAssetAllowed: true
            }
        };

        // 2. Tembak PATCH
        let response = await axios.patch(url, payload, { headers, validateStatus: (s) => s < 500 });

        if (response.status === 200) {
            const cek = await axios.get(url, { headers });
            const isAktif = cek.data.permissions?.IsThirdPartyAssetAllowed;
            
            if (isAktif) {
                return res.json({ success: true, message: `🔥 TEMBUS!`, statusSekarang: "✅ NYALA (True)" });
            } else {
                return res.status(400).json({ success: false, message: "Status False.", statusSekarang: "❌ MATI (False)" });
            }
        } else {
            // Ambil pesan error asli
            let robloxMessage = response.data?.errors?.[0]?.message || JSON.stringify(response.data);
            return res.status(400).json({ 
                success: false, 
                message: `Ditolak (${response.status}): ${robloxMessage}`, 
                statusSekarang: "❌ MATI (False)" 
            });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
