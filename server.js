const express = require('express');
const axios = require('axios');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/enable-third-party', async (req, res) => {
    const { cookie, placeId } = req.body;

    if (!cookie || !placeId) {
        return res.status(400).json({ error: 'Cookie dan Place ID wajib diisi.' });
    }

    const headers = {
        'Cookie': `.ROBLOSECURITY=${cookie}`,
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Origin': 'https://create.roblox.com',
        'Referer': 'https://create.roblox.com/'
    };

    try {
        // 1. Konversi Place ID ke Universe ID
        let universeId;
        try {
            const uniRes = await axios.get(`https://apis.roproxy.com/universes/v1/places/${placeId}/universe`, { headers });
            universeId = uniRes.data.universeId;
        } catch (err) {
            return res.status(400).json({ error: 'Gagal mendapatkan Universe ID lewat Proxy.' });
        }

        const configUrl = `https://develop.roproxy.com/v2/universes/${universeId}/configuration`;
        const payload = {
            permissions: {
                IsThirdPartyAssetAllowed: true
            }
        };

        // 2. Trik CSRF: Lakukan PATCH tanpa token untuk memancing token baru
        let csrfToken = "";
        try {
            const errorResponse = await axios.patch(configUrl, payload, {
                headers: headers,
                validateStatus: (status) => status === 403 // Kita sengaja menangkap error 403
            });
            // Ambil token dari header respons error
            if (errorResponse.headers['x-csrf-token']) {
                csrfToken = errorResponse.headers['x-csrf-token'];
            }
        } catch (e) {
            console.log("Gagal memancing token:", e.message);
        }

        // 3. Kirim ulang PATCH dengan token yang baru didapat
        if (!csrfToken) {
            throw new Error("Gagal mendapatkan token CSRF dari Roblox Proxy.");
        }

        headers['X-CSRF-TOKEN'] = csrfToken;

        const response = await axios.patch(configUrl, payload, {
            headers: headers,
            validateStatus: (status) => status < 500 
        });

        if (response.status !== 200) {
            throw new Error(`Roblox Proxy Error: ${response.status} - ${JSON.stringify(response.data)}`);
        }

        // 4. Verifikasi Status
        const cekStatus = await axios.get(configUrl, { headers });
        const permissions = cekStatus.data.permissions || {};
        const isAktif = permissions.IsThirdPartyAssetAllowed === true;

        res.json({
            success: true,
            message: `Diproses via Proxy. Universe ID: ${universeId}`,
            statusSekarang: isAktif ? "✅ NYALA (True)" : "❌ MATI/GAGAL (False)"
        });

    } catch (error) {
        console.error("Error Backend:", error.message);
        res.status(500).json({
            error: 'Gagal mengaktifkan setting via Proxy.',
            details: error.response?.data || error.message
        });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
