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
        'Content-Type': 'application/json'
    };

    try {
        // 1. Konversi Place ID ke Universe ID
        let universeId = placeId;
        try {
            const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
            universeId = uniRes.data.universeId;
        } catch (err) {
            console.log("Gagal convert ID, menggunakan asumsi Place ID == Universe ID");
        }

        // 2. URL Endpoint untuk Settings (Kita coba versi v2 / settings)
        const url = `https://develop.roblox.com/v2/universes/${universeId}/settings`;
        
        // 3. Payload lengkap (meniru persis yang dikirim Web Roblox)
        const payload = { 
            "isThirdPartyAssetAllowed": true 
        };

        // --- EKSEKUSI PATCH ---
        let response = await axios.patch(url, payload, {
            headers: headers,
            validateStatus: (status) => status < 500 
        });

        // Handle CSRF Token jika 403
        if (response.status === 403 && response.headers['x-csrf-token']) {
            const csrfToken = response.headers['x-csrf-token'];
            response = await axios.patch(url, payload, {
                headers: {
                    ...headers,
                    'X-CSRF-TOKEN': csrfToken
                }
            });
        }

        // Jika endpoint settings gagal, coba fallback ke endpoint v1 configuration lama
        if (response.status !== 200) {
            console.log("Endpoint settings gagal, mencoba fallback v1 configuration...");
            const fallbackUrl = `https://develop.roblox.com/v1/universes/${universeId}/configuration`;
            const fallbackPayload = { "isThirdPartyAssetAllowed": true };
            
            response = await axios.patch(fallbackUrl, fallbackPayload, {
                headers: headers,
                validateStatus: (status) => status < 500 
            });
            
            if (response.status === 403 && response.headers['x-csrf-token']) {
                response = await axios.patch(fallbackUrl, fallbackPayload, {
                    headers: { ...headers, 'X-CSRF-TOKEN': response.headers['x-csrf-token'] }
                });
            }
        }

        // 4. Cek Status Terbaru
        const cekUrl = `https://develop.roblox.com/v2/universes/${universeId}/settings`;
        const cekStatus = await axios.get(cekUrl, { headers });
        const isAktif = cekStatus.data.isThirdPartyAssetAllowed;

        res.json({ 
            success: true, 
            message: `Berhasil memproses Universe ID: ${universeId}`,
            statusSekarang: isAktif ? "✅ NYALA (True)" : "❌ MATI/GAGAL (False)" 
        });

    } catch (error) {
        console.error("Error Backend:", error.message);
        res.status(500).json({ 
            error: 'Gagal mengaktifkan setting.', 
            details: error.response?.data || error.message 
        });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
