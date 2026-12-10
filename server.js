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
        const headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${placeId}/configure`
        };

        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const universeId = uniRes.data.universeId;

        // JALUR BARU: APIS.ROBLOX.COM (Bukan develop.roblox.com)
        const configUrl = `https://apis.roblox.com/universes/v1/universes/${universeId}/configuration`;

        let logs = [];
        let success = false;
        
        // Format standar yang biasa diterima API baru
        const payload = { 
            permissions: { 
                IsThirdPartyAssetAllowed: true 
            } 
        };

        logs.push(`[COBA] Nembak apis.roblox.com...`);

        // Ambil CSRF Token dari jalur baru
        let csrfToken = "";
        try {
            const probeRes = await axios.patch(configUrl, payload, { headers, validateStatus: (s) => s === 403 || s === 200 });
            if (probeRes.headers['x-csrf-token']) {
                csrfToken = probeRes.headers['x-csrf-token'];
            }
        } catch (e) {
            logs.push(`[X] Gagal pancing token: ${e.message}`);
        }

        if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

        // Tembak!
        try {
            const response = await axios.patch(configUrl, payload, { headers, validateStatus: (s) => s < 500 });
            
            if (response.status === 200) {
                // Cek Status Terbaru
                const cek = await axios.get(configUrl, { headers });
                const data = cek.data;
                
                // Cek di berbagai kemungkinan posisi
                const isAktif = data.permissions?.IsThirdPartyAssetAllowed || 
                                data.IsThirdPartyAssetAllowed || 
                                data.isThirdPartyAssetAllowed;

                if (isAktif === true) {
                    success = true;
                    logs.push(`[✓] JACKPOT! APIS.ROBLOX.COM BERHASIL!`);
                } else {
                    logs.push(`[X] 200 OK, tapi status di server masih False.`);
                }
            } else {
                logs.push(`[X] Gagal, Status: ${response.status}`);
            }
        } catch (err) {
            logs.push(`[X] Error Tembak: ${err.response?.status || err.message}`);
        }

        if (success) {
            return res.json({ success: true, message: `🔥 TEMBUS! JALUR APIS BERHASIL!`, statusSekarang: "✅ NYALA (True)", logs });
        } else {
            return res.status(400).json({ success: false, message: `Jalur apis.roblox.com juga ditolak.`, statusSekarang: "❌ MATI (False)", logs });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
