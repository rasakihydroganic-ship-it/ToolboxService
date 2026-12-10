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
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${placeId}/configure`
        };

        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const universeId = uniRes.data.universeId;

        // KOMBINASI ENDPOINT & PAYLOAD
        const attempts = [
            {
                name: "V1 Nested",
                url: `https://develop.roblox.com/v1/universes/${universeId}/configuration`,
                payload: { permissions: { IsThirdPartyAssetAllowed: true } }
            },
            {
                name: "V1 Flat",
                url: `https://develop.roblox.com/v1/universes/${universeId}/configuration`,
                payload: { IsThirdPartyAssetAllowed: true }
            },
            {
                name: "V2 Nested (Paksa)",
                url: `https://develop.roblox.com/v2/universes/${universeId}/configuration`,
                payload: { permissions: { IsThirdPartyAssetAllowed: true } }
            },
            {
                name: "V2 Flat (Paksa)",
                url: `https://develop.roblox.com/v2/universes/${universeId}/configuration`,
                payload: { IsThirdPartyAssetAllowed: true }
            }
        ];

        let logs = [];
        let success = false;

        for (const attempt of attempts) {
            logs.push(`[COBA] ${attempt.name}`);

            // 1. Ambil Token (Pancing)
            let csrfToken = "";
            try {
                const probeRes = await axios.patch(attempt.url, attempt.payload, { headers, validateStatus: (s) => s === 403 || s === 200 });
                if (probeRes.headers['x-csrf-token']) csrfToken = probeRes.headers['x-csrf-token'];
                
                // Kalau langsung 200, berarti sukses!
                if (probeRes.status === 200) {
                    const cek = await axios.get(attempt.url, { headers });
                    const isAktif = cek.data.permissions?.IsThirdPartyAssetAllowed || cek.data.IsThirdPartyAssetAllowed;
                    if (isAktif) { success = true; logs.push(`[✓] ${attempt.name} BERHASIL!`); break; }
                }
            } catch (e) {}

            if (csrfToken) {
                headers['X-CSRF-TOKEN'] = csrfToken;
                try {
                    const finalRes = await axios.patch(attempt.url, attempt.payload, { headers });
                    if (finalRes.status === 200) {
                        const cek = await axios.get(attempt.url, { headers });
                        const isAktif = cek.data.permissions?.IsThirdPartyAssetAllowed || cek.data.IsThirdPartyAssetAllowed;
                        if (isAktif) { success = true; logs.push(`[✓] ${attempt.name} BERHASIL!`); break; }
                        else { logs.push(`[X] ${attempt.name} 200 tapi False.`); }
                    }
                } catch (err) {
                    logs.push(`[X] ${attempt.name} Error: ${err.response?.status || err.message}`);
                }
            } else {
                logs.push(`[X] ${attempt.name} Gagal dapet token.`);
            }
        }

        if (success) {
            return res.json({ success: true, message: `🔥 TEMBUS!`, statusSekarang: "✅ NYALA (True)", logs });
        } else {
            return res.status(400).json({ success: false, message: `Semua kombinasi ditolak.`, statusSekarang: "❌ MATI (False)", logs });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
