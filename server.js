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
        try {
            const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
            universeId = uniRes.data.universeId;
        } catch (err) {
            return res.status(400).json({ error: 'Place ID tidak valid.' });
        }

        const url = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        let headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${universeId}/configure`
        };

        // Ambil CSRF Token
        let csrfToken = "";
        try {
            const getRes = await axios.get(url, { headers, validateStatus: (s) => s === 403 || s === 200 });
            if (getRes.headers['x-csrf-token']) csrfToken = getRes.headers['x-csrf-token'];
        } catch (e) {}

        if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

        const payload = {
            permissions: {
                IsThirdPartyAssetAllowed: true
            }
        };

        // TEMBAK!
        let response = await axios.patch(url, payload, { headers, validateStatus: (s) => s < 500 });

        // ============================================
        // FIX: BACA PESAN ERROR ASLI DARI ROBLOX
        // ============================================
        if (response.status === 200) {
            const cek = await axios.get(url, { headers });
            const isAktif = cek.data.permissions?.IsThirdPartyAssetAllowed;
            
            if (isAktif) {
                return res.json({ success: true, message: `🔥 TEMBUS!`, statusSekarang: "✅ NYALA (True)" });
            } else {
                return res.status(400).json({ success: false, message: "Pintu kebuka, tapi status False.", statusSekarang: "❌ MATI (False)" });
            }
        } else {
            // Kalau 403 / 400, kita bongkar isi pesan Roblox-nya
            let robloxMessage = "";
            if (response.data && response.data.errors && response.data.errors.length > 0) {
                robloxMessage = response.data.errors[0].message; // Ambil pesan asli
            } else {
                robloxMessage = JSON.stringify(response.data);
            }

            return res.status(400).json({ 
                success: false, 
                message: `Ditolak Roblox (Status ${response.status}): ${robloxMessage}`, 
                statusSekarang: "❌ MATI (False)" 
            });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
