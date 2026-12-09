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

        // 2. Endpoint Asli Roblox
        const targetUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        // 3. Headers Spoofing (Biar dikira browser beneran)
        let headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${universeId}/configure`
        };

        // 4. PAYLOAD "Kitab Suci"
        const payload = { 
            settings: {
                permissions: {
                    IsThirdPartyAssetAllowed: true
                }
            }
        };

        // 5. Kumpulan Proxy Web Unblocker (Gratisan)
        // Kita suruh proxy ini yang nembak Roblox, bukan Railway kita
        const proxyUrls = [
            `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`,
            `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
            `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(targetUrl)}`
        ];

        let isSuccess = false;
        let lastError = "";

        for (let i = 0; i < proxyUrls.length; i++) {
            const proxyUrl = proxyUrls[i];
            console.log(`\n[Mencoba Proxy ${i+1}: ${proxyUrl.split('/')[2]}]`);

            try {
                // Ambil CSRF Token lewat proxy
                let csrfToken = "";
                try {
                    const getRes = await axios.get(proxyUrl, { headers, validateStatus: (s) => s === 403 || s === 200 });
                    if (getRes.headers['x-csrf-token']) csrfToken = getRes.headers['x-csrf-token'];
                } catch (e) {}

                if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

                // Tembak lewat proxy pakai POST (kadang proxy ngeblokir PATCH)
                let response = await axios.post(proxyUrl, payload, { 
                    headers: { ...headers, 'X-HTTP-Method-Override': 'PATCH' }, 
                    validateStatus: (s) => s < 500 
                });

                // Kalau POST gagal, coba PATCH
                if (response.status !== 200) {
                    response = await axios.patch(proxyUrl, payload, { 
                        headers: headers, 
                        validateStatus: (s) => s < 500 
                    });
                }

                if (response.status === 200) {
                    // Cek status terbaru lewat proxy
                    const cek = await axios.get(proxyUrl, { headers });
                    const data = cek.data;
                    const isAktif = data.settings?.permissions?.IsThirdPartyAssetAllowed || data.permissions?.IsThirdPartyAssetAllowed;

                    if (isAktif) {
                        isSuccess = true;
                        break;
                    } else {
                        lastError = `Proxy ${i+1} jalan, tapi status False.`;
                    }
                } else {
                    lastError = `Proxy ${i+1} Status: ${response.status}`;
                }
            } catch (err) {
                lastError = `Proxy ${i+1} Error: ${err.message}`;
            }
        }

        if (isSuccess) {
            return res.json({ success: true, message: `🔥 JACKPOT! WEB PROXY BERHASIL TEMBUS!`, statusSekarang: "✅ NYALA (True)" });
        } else {
            return res.status(400).json({ 
                success: false, 
                message: `Semua Proxy Gagal. Error: ${lastError}`, 
                statusSekarang: "❌ MATI (False)" 
            });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
