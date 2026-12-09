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
        // --- LANGKAH 1: KONVERSI PLACE ID KE UNIVERSE ID ---
        let universeId = placeId;
        
        try {
            const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
            universeId = uniRes.data.universeId;
        } catch (err) {
            console.log("Gagal convert ID, mencoba asumsi Place ID == Universe ID");
        }

        // --- LANGKAH 2: TEMBAK API KONFIGURASI ---
        const url = `https://develop.roblox.com/v1/universes/${universeId}/configuration`;
        
        // Payload fallback: kita coba beberapa format penamaan yang biasa dipakai Roblox
        const payload = { 
            "isThirdPartyAssetAllowed": true,
            "IsThirdPartyAssetAllowed": true 
        };

        let response = await axios.patch(url, payload, {
            headers: headers,
            validateStatus: (status) => status < 500 
        });

        // Jika 403, ambil CSRF Token dan kirim ulang
        if (response.status === 403 && response.headers['x-csrf-token']) {
            const csrfToken = response.headers['x-csrf-token'];
            response = await axios.patch(url, payload, {
                headers: {
                    ...headers,
                    'X-CSRF-TOKEN': csrfToken
                }
            });
        }

        if (response.status !== 200) {
            throw new Error(`Roblox API Error: ${response.status} - ${JSON.stringify(response.data)}`);
        }

        // --- LANGKAH 3: CEK STATUS TERBARU ---
        const cekStatus = await axios.get(url, { headers });
        const isAktif = cekStatus.data.isThirdPartyAssetAllowed || cekStatus.data.IsThirdPartyAssetAllowed;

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
