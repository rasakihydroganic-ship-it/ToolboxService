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

        let isSuccess = false;
        let attemptLogs = [];
        let lastRealError = "";

        // Looping 3 kali buat jaga-jaga token expired
        for (let i = 1; i <= 3; i++) {
            attemptLogs.push(`--- Percobaan Ke-${i} ---`);
            
            // 1. Tarik Token Pakai Axios (dengan validasi status)
            let csrfToken = "";
            try {
                const getRes = await axios.get(url, { headers, validateStatus: (s) => s === 403 || s === 200 });
                
                if (getRes.headers['x-csrf-token']) {
                    csrfToken = getRes.headers['x-csrf-token'];
                }
            } catch (error) {
                attemptLogs.push(`Gagal ambil token: ${error.message}`);
            }

            if (!csrfToken) {
                attemptLogs.push(`❌ Token kosong di percobaan ${i}`);
                continue;
            }

            attemptLogs.push(`✅ Token didapat: ${csrfToken.substring(0, 10)}...`);

            // 2. LANGSUNG TEMBAK TANPA JEDA
            headers['X-CSRF-TOKEN'] = csrfToken;
            
            try {
                let response = await axios.patch(url, payload, { headers, validateStatus: (s) => s < 500 });

                if (response.status === 200) {
                    // Cek apakah beneran nyala
                    const cek = await axios.get(url, { headers });
                    const isAktif = cek.data.permissions?.IsThirdPartyAssetAllowed;
                    
                    if (isAktif) {
                        isSuccess = true;
                        break; 
                    } else {
                        lastRealError = "Request 200 OK, tapi status di server masih False.";
                    }
                } else {
                    // Tangkap pesan error asli dari Roblox
                    if (response.data && response.data.errors) {
                        lastRealError = response.data.errors[0].message;
                    } else {
                        lastRealError = `HTTP ${response.status}`;
                    }
                    attemptLogs.push(`❌ PATCH Gagal: ${lastRealError}`);
                }
            } catch (err) {
                lastRealError = err.message;
                attemptLogs.push(`❌ Error Sistem: ${lastRealError}`);
            }

            // Jeda 1 detik sebelum coba lagi (kalau gagal)
            await new Promise(r => setTimeout(r, 1000));
        }

        // 3. KIRIM HASIL
        if (isSuccess) {
            return res.json({ 
                success: true, 
                message: `🔥 TEMBUS! FORMAT & TOKEN SINKRON!`, 
                statusSekarang: "✅ NYALA (True)",
                logs: attemptLogs
            });
        } else {
            return res.status(400).json({ 
                success: false, 
                message: `Gagal. Error: ${lastRealError}`, 
                statusSekarang: "❌ MATI (False)",
                logs: attemptLogs
            });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
