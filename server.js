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
        let universeId = placeId;
        try {
            const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
            universeId = uniRes.data.universeId;
        } catch (err) {
            return res.status(400).json({ error: 'Place ID tidak valid.' });
        }

        // 2. PAYLOAD "KITAB SUCI" (100% sesuai dokumentasi Roblox)
        const payload = {
            permissions: {
                IsThirdPartyAssetAllowed: true
            }
        };

        // 3. ENDPOINT FINAL (Kita tembak 3 sekaligus)
        const endpoints = [
            `https://develop.roblox.com/v2/universes/${universeId}/configuration`,
            `https://apis.roblox.com/universes/v1/universes/${universeId}/configuration`,
            `https://develop.roblox.com/v1/universes/${universeId}/configuration`
        ];

        let success = false;
        let lastErr = "";
        let logs = [];

        // 4. HEADER HYPER-AGRESSIVE
        const headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${universeId}/configure`,
            'X-Forwarded-For': '127.0.0.1', // Spoof IP biar dikira internal
            'X-Real-IP': '127.0.0.1'
        };

        // 5. EKSEKUSI (Tembak 3 Endpoint x 2 Method)
        for (let i = 0; i < endpoints.length; i++) {
            const url = endpoints[i];
            
            // Ambil CSRF Token
            let csrfToken = "";
            try {
                const getRes = await axios.get(url, { headers, validateStatus: (s) => s === 403 || s === 200 });
                if (getRes.headers['x-csrf-token']) {
                    csrfToken = getRes.headers['x-csrf-token'];
                    headers['X-CSRF-TOKEN'] = csrfToken;
                }
            } catch (e) {}

            // Tembak pakai PATCH dan POST
            for (const method of ['patch', 'post']) {
                logs.push(`Mencoba Endpoint ${i+1} pakai ${method.toUpperCase()}`);
                
                try {
                    let response = await axios({
                        method: method,
                        url: url,
                        data: payload,
                        headers: headers,
                        validateStatus: (s) => s < 500
                    });

                    // Jika 200, langsung cek!
                    if (response.status === 200 || response.status === 204) {
                        const cek = await axios.get(url, { headers });
                        const data = cek.data;
                        
                        // Cek di berbagai kemungkinan
                        const isAktif = data.permissions?.IsThirdPartyAssetAllowed || 
                                        data.settings?.permissions?.IsThirdPartyAssetAllowed ||
                                        data.isThirdPartyAssetAllowed;

                        if (isAktif) {
                            success = true;
                            break;
                        } else {
                            lastErr = `Endpoint ${i+1} ${method} OK, tapi status False (Roblox bohong).`;
                        }
                    } else {
                        lastErr = `Endpoint ${i+1} ${method} Error: ${response.status}`;
                    }
                } catch (err) {
                    lastErr = `Endpoint ${i+1} ${method} Error: ${err.message}`;
                }
            }
            if (success) break;
        }

        // 6. HASIL
        if (success) {
            return res.json({ 
                success: true, 
                message: `🔥 FIX BERHASIL! BENTENG ROBLOX RUNTUH!`, 
                statusSekarang: "✅ NYALA (True)",
                logs: logs
            });
        } else {
            return res.status(400).json({ 
                success: false, 
                message: `Fix Gagal. ${lastErr}`, 
                statusSekarang: "❌ MATI (False)",
                logs: logs 
            });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
