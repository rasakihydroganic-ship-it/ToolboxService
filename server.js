const express = require('express');
const axios = require('axios');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/custom-bypass', async (req, res) => {
    const { cookie, placeId } = req.body;

    if (!placeId) {
        return res.status(400).json({ error: 'Place ID wajib diisi.' });
    }

    try {
        // 1. Dapatkan Universe ID
        let universeId = placeId;
        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        universeId = uniRes.data.universeId;

        // ==========================================
        // JIKA COOKIE DIISI: COBA BYPASS
        // ==========================================
        if (cookie && cookie.trim() !== "") {
            const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;
            let headers = {
                'Cookie': `.ROBLOSECURITY=${cookie}`,
                'Content-Type': 'application/json',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
                'Origin': 'https://create.roblox.com',
                'Referer': `https://create.roblox.com/dashboard/creations/experiences/${universeId}/configure`
            };

            // Ambil CSRF Token
            let csrfToken = "";
            try {
                const getRes = await axios.get(configUrl, { headers, validateStatus: (s) => s === 403 || s === 200 });
                if (getRes.headers['x-csrf-token']) csrfToken = getRes.headers['x-csrf-token'];
            } catch (e) {}

            if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

            // Daftar Payload Agresif
            const payloads = [
                { settings: { permissions: { IsThirdPartyAssetAllowed: true } } },
                { permissions: { IsThirdPartyAssetAllowed: true } },
                { IsThirdPartyAssetAllowed: true },
                { permissions: { isThirdPartyAssetAllowed: true } },
                [{ op: "replace", path: "/settings/permissions/IsThirdPartyAssetAllowed", value: true }]
            ];

            let success = false;
            let lastErr = "";

            for (let i = 0; i < payloads.length; i++) {
                try {
                    let patchRes = await axios.patch(configUrl, payloads[i], { headers, validateStatus: (s) => s < 500 });
                    
                    if (patchRes.status === 200) {
                        const cek = await axios.get(configUrl, { headers });
                        const isAktif = cek.data.settings?.permissions?.IsThirdPartyAssetAllowed || cek.data.permissions?.IsThirdPartyAssetAllowed || cek.data.IsThirdPartyAssetAllowed;
                        
                        if (isAktif) {
                            success = true;
                            break;
                        } else {
                            lastErr = `Payload ${i+1} 200 OK, tapi status False.`;
                        }
                    } else {
                        lastErr = `Payload ${i+1} Error: ${patchRes.status}`;
                    }
                } catch (err) {
                    lastErr = `Payload ${i+1} Exception: ${err.message}`;
                }
            }

            if (success) {
                return res.json({ success: true, message: `🔥 COOKIE TEMBUS!`, statusSekarang: "✅ NYALA (True)" });
            } else {
                // Kalau bypass gagal, balikin error (jangan ke info game)
                return res.status(400).json({ 
                    success: false, 
                    message: `Cookie ditolak WAF Roblox. (${lastErr})`, 
                    statusSekarang: "❌ MATI (False)" 
                });
            }
        }

        // ==========================================
        // JIKA COOKIE KOSONG: INFO GAME
        // ==========================================
        const infoRes = await axios.get(`https://games.roblox.com/v1/games?universeIds=${universeId}`);
        const gameData = infoRes.data.data[0];

        return res.json({ 
            success: true, 
            message: `Mode Info Game (Tanpa Cookie):`,
            infoGame: {
                Nama: gameData.name,
                Pemain: gameData.playing,
                Kunjungan: gameData.visits
            }
        });

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
