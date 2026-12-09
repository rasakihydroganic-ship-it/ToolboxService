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

        const payload = {
            permissions: {
                IsThirdPartyAssetAllowed: true
            }
        };

        let success = false;
        let attempts = 0;
        let lastErrorMsg = "";

        // LOOPING: Coba maksimal 5 kali kalau token invalid
        while (attempts < 5 && !success) {
            attempts++;
            console.log(`Percobaan ke-${attempts}...`);

            // 1. Ambil Token Baru
            let csrfToken = "";
            try {
                const getRes = await axios.get(url, { headers, validateStatus: (s) => s === 403 || s === 200 });
                csrfToken = getRes.headers['x-csrf-token'];
            } catch (e) {}

            if (!csrfToken) {
                lastErrorMsg = "Gagal dapat CSRF Token di percobaan " + attempts;
                continue; // Ulangi
            }

            // 2. Set Token di Header
            headers['X-CSRF-TOKEN'] = csrfToken;

            // 3. Tembak PATCH
            try {
                let response = await axios.patch(url, payload, { headers, validateStatus: (s) => s < 500 });

                if (response.status === 200) {
                    // Cek Hasil
                    const cek = await axios.get(url, { headers });
                    const isAktif = cek.data.permissions?.IsThirdPartyAssetAllowed;
                    
                    if (isAktif) {
                        success = true;
                        break; // KELUAR KARENA SUKSES
                    } else {
                        lastErrorMsg = "Status 200 tapi False.";
                    }
                } else {
                    // Ambil pesan error asli dari Roblox
                    if (response.data && response.data.errors && response.data.errors.length > 0) {
                        lastErrorMsg = response.data.errors[0].message;
                    } else {
                        lastErrorMsg = `Error ${response.status}`;
                    }
                }
            } catch (err) {
                lastErrorMsg = err.message;
            }

            // Kasih jeda 1 detik sebelum coba lagi
            await new Promise(r => setTimeout(r, 1000));
        }

        // HASIL AKHIR
        if (success) {
            return res.json({ success: true, message: `🔥 TEMBUS! Token Sinkron!`, statusSekarang: "✅ NYALA (True)" });
        } else {
            return res.status(400).json({ 
                success: false, 
                message: `Gagal setelah ${attempts} percobaan. Error terakhir: ${lastErrorMsg}`, 
                statusSekarang: "❌ MATI (False)" 
            });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
