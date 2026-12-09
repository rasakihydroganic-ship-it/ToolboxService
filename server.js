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

    // HEADERS PENYAMARAN BROWSER
    const headers = {
        'Cookie': `.ROBLOSECURITY=${cookie}`,
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Origin': 'https://create.roblox.com',
        'Referer': 'https://create.roblox.com/',
        'Accept': 'application/json, text/plain, */*'
    };

    try {
        // 1. Konversi Place ID ke Universe ID (Lewat RoProxy)
        let universeId;
        try {
            const uniRes = await axios.get(`https://apis.roproxy.com/universes/v1/places/${placeId}/universe`, { headers });
            universeId = uniRes.data.universeId;
        } catch (err) {
            return res.status(400).json({ error: 'Gagal mendapatkan Universe ID lewat Proxy. Pastikan Place ID benar.' });
        }

        // 2. Endpoint Konfigurasi (LEWAT PROXY)
        const configUrl = `https://develop.roproxy.com/v2/universes/${universeId}/configuration`;

        // 3. Payload Resmi (IsThirdPartyAssetAllowed di dalam permissions)
        const payload = {
            permissions: {
                IsThirdPartyAssetAllowed: true
            }
        };

        // 4. Ambil CSRF Token dari Proxy
        let csrfToken = "";
        try {
            const getRes = await axios.get(configUrl, {
                headers: headers,
                validateStatus: (status) => status === 403 || status === 200
            });
            if (getRes.headers['x-csrf-token']) {
                csrfToken = getRes.headers['x-csrf-token'];
            }
        } catch (e) {
            console.log("Gagal ambil CSRF token dari proxy:", e.message);
        }

        if (csrfToken) {
            headers['X-CSRF-TOKEN'] = csrfToken;
        }

        // 5. Tembak PATCH (Lewat Proxy)
        const response = await axios.patch(configUrl, payload, {
            headers: headers,
            validateStatus: (status) => status < 500 
        });

        if (response.status !== 200) {
            throw new Error(`Roblox Proxy Error: ${response.status} - ${JSON.stringify(response.data)}`);
        }

        // 6. Verifikasi Status Terbaru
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
