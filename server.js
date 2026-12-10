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
        const baseHeaders = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${placeId}/configure`
        };

        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const universeId = uniRes.data.universeId;
        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        let logs = [];
        let success = false;

        // Variasi Payload yang bakal dicoba
        const attempts = [
            {
                name: "URLEncoded (Huruf Besar)",
                data: { IsThirdPartyAssetAllowed: true }
            },
            {
                name: "URLEncoded (Huruf Kecil)",
                data: { isThirdPartyAssetAllowed: true }
            },
            {
                name: "URLEncoded Nested (Huruf Besar)",
                data: { "permissions.IsThirdPartyAssetAllowed": true }
            }
        ];

        for (const attempt of attempts) {
            logs.push(`[COBA] ${attempt.name}`);

            // 1. Ambil CSRF Token (Pake JSON biasa dulu buat pancing)
            let csrfToken = "";
            try {
                const probeRes = await axios.patch(configUrl, attempt.data, { 
                    headers: { ...baseHeaders, 'Content-Type': 'application/json' }, 
                    validateStatus: (s) => s === 403 || s === 200 
                });
                if (probeRes.headers['x-csrf-token']) {
                    csrfToken = probeRes.headers['x-csrf-token'];
                }
            } catch (e) {}

            if (csrfToken) baseHeaders['X-CSRF-TOKEN'] = csrfToken;

            // 2. Tembak Pake x-www-form-urlencoded
            try {
                const params = new URLSearchParams();
                for (const [key, value] of Object.entries(attempt.data)) {
                    params.append(key, value);
                }

                const response = await axios.patch(configUrl, params, {
                    headers: { 
                        ...baseHeaders, 
                        'Content-Type': 'application/x-www-form-urlencoded' 
                    },
                    validateStatus: (s) => s < 500
                });

                if (response.status === 200) {
                    // 3. Cek Status
                    const cek = await axios.get(configUrl, { headers: baseHeaders });
                    const data = cek.data;
                    const isAktif = data.permissions?.IsThirdPartyAssetAllowed || 
                                    data.IsThirdPartyAssetAllowed || 
                                    data.isThirdPartyAssetAllowed;

                    if (isAktif === true) {
                        success = true;
                        logs.push(`[✓] JACKPOT! ${attempt.name} BERHASIL!`);
                        break;
                    } else {
                        logs.push(`[X] ${attempt.name} 200 OK, tapi masih False.`);
                    }
                } else {
                    logs.push(`[X] ${attempt.name} Gagal: Status ${response.status}`);
                }
            } catch (err) {
                logs.push(`[X] ${attempt.name} Error: ${err.response?.status || err.message}`);
            }
        }

        if (success) {
            return res.json({ success: true, message: `🔥 TEMBUS! FORMAT URLENCODED BERHASIL!`, statusSekarang: "✅ NYALA (True)", logs });
        } else {
            return res.status(400).json({ success: false, message: `Semua format urlencoded ditolak.`, statusSekarang: "❌ MATI (False)", logs });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
