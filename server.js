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

        // 2. URL Endpoint (Pakai V2 dengan Query Parameter)
        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration?updateMask=permissions.IsThirdPartyAssetAllowed`;

        // 3. Headers Standar (Jangan terlalu banyak header aneh, WAF malah curiga)
        let headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${universeId}/configure`
        };

        // 4. Payload (Nested)
        const payload = {
            permissions: {
                IsThirdPartyAssetAllowed: true
            }
        };

        // 5. Ambil CSRF Token
        let csrfToken = "";
        try {
            const getRes = await axios.get(`https://develop.roblox.com/v2/universes/${universeId}/configuration`, {
                headers: headers,
                validateStatus: (status) => status === 403
            });
            csrfToken = getRes.headers['x-csrf-token'];
        } catch (e) {}

        if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

        // 6. TEMBAK PAKAI POST (Bukan PATCH, kadang WAF lebih longgar)
        let response = await axios.post(configUrl, payload, {
            headers: headers,
            validateStatus: (status) => status < 500
        });

        // Kalau POST gagal, coba PATCH lagi
        if (response.status !== 200) {
            response = await axios.patch(configUrl, payload, {
                headers: headers,
                validateStatus: (status) => status < 500
            });
        }

        // 7. Cek Hasil
        if (response.status === 200) {
            const cek = await axios.get(`https://develop.roblox.com/v2/universes/${universeId}/configuration`, { headers });
            const isAktif = cek.data.permissions?.IsThirdPartyAssetAllowed;
            
            if (isAktif) {
                return res.json({ success: true, message: `🔥 BERHASIL!`, statusSekarang: "✅ NYALA (True)" });
            }
        }
        
        // Kalau sampai sini berarti 403 lagi
        throw new Error(`Roblox nolak. Status: ${response.status}`);

    } catch (error) {
        res.status(500).json({ 
            error: 'Bypass Gagal.', 
            details: error.response?.data || error.message 
        });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
