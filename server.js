const express = require('express');
const axios = require('axios');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ==========================================
// ENDPOINT /debug (Bongkar Semua Data Roblox)
// ==========================================
app.get('/debug', async (req, res) => {
    const { cookie, placeId } = req.query;

    if (!placeId) {
        return res.status(400).json({ error: 'Place ID wajib diisi di URL! Contoh: /debug?placeId=131527527503665' });
    }

    try {
        const headers = {
            'Cookie': cookie ? `.ROBLOSECURITY=${cookie}` : '',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
        };

        // 1. Ambil Universe ID
        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const universeId = uniRes.data.universeId;

        let debugData = {
            universe_id: universeId,
            place_id: placeId,
            cek_api: {}
        };

        // 2. Cek API V2 Configuration (Biasa kita pakai)
        try {
            const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;
            const resConfig = await axios.get(configUrl, { headers });
            debugData.cek_api.v2_configuration = resConfig.data;
        } catch (e) {
            debugData.cek_api.v2_configuration = { error: e.message };
        }

        // 3. Cek API V1 Configuration (Kadang beda isi)
        try {
            const configV1Url = `https://develop.roblox.com/v1/universes/${universeId}/configuration`;
            const resConfigV1 = await axios.get(configV1Url, { headers });
            debugData.cek_api.v1_configuration = resConfigV1.data;
        } catch (e) {
            debugData.cek_api.v1_configuration = { error: e.message };
        }

        // 4. Cek API Games (Info Publik)
        try {
            const gamesUrl = `https://games.roblox.com/v1/games?universeIds=${universeId}`;
            const resGames = await axios.get(gamesUrl, { headers });
            debugData.cek_api.games_public = resGames.data.data[0];
        } catch (e) {
            debugData.cek_api.games_public = { error: e.message };
        }

        // 5. Cek API Settings (Endpoint Rahasia Lain)
        try {
            const settingsUrl = `https://apis.roblox.com/universes/v1/universes/${universeId}/settings`;
            const resSettings = await axios.get(settingsUrl, { headers });
            debugData.cek_api.v1_settings = resSettings.data;
        } catch (e) {
            debugData.cek_api.v1_settings = { error: e.message };
        }

        res.json(debugData);

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

// ==========================================
// ENDPOINT /api/custom-bypass (Form Utama)
// ==========================================
app.post('/api/custom-bypass', async (req, res) => {
    const { cookie, placeId } = req.body;

    if (!placeId) {
        return res.status(400).json({ error: 'Place ID wajib diisi.' });
    }

    try {
        const headers = {
            'Cookie': cookie ? `.ROBLOSECURITY=${cookie}` : '',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
        };

        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const universeId = uniRes.data.universeId;

        // Jika Cookie Kosong, Lempar ke Mode Info Game
        if (!cookie || cookie.trim() === "") {
            const infoRes = await axios.get(`https://games.roblox.com/v1/games?universeIds=${universeId}`);
            const gameData = infoRes.data.data[0];
            return res.json({ 
                success: true, 
                message: `Mode Info Game (Tanpa Cookie):`,
                statusSekarang: "ℹ️ INFO GAME",
                infoGame: {
                    Nama: gameData.name,
                    Pemain: gameData.playing,
                    Kunjungan: gameData.visits
                }
            });
        }

        // Jika Cookie Diisi, Tembak Bypass
        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        // Cek Pemilik
        try {
            const ownerRes = await axios.get(`https://apis.roblox.com/universes/v1/universes/${universeId}/creator`, { headers });
            const ownerId = ownerRes.data.creatorId;
            const myUser = await axios.get('https://users.roblox.com/v1/users/authenticated', { headers });
            if (ownerId.toString() !== myUser.data.id.toString() && ownerRes.data.creatorType === "User") {
                return res.status(400).json({ success: false, message: `Akun ini (${myUser.data.name}) bukan pemilik game ini.`, statusSekarang: "❌ BUKAN PEMILIK" });
            }
        } catch (e) {}

        // Ambil Token
        let csrfToken = "";
        try {
            const probeRes = await axios.patch(configUrl, {}, { headers, validateStatus: (s) => s === 403 });
            if (probeRes.headers['x-csrf-token']) csrfToken = probeRes.headers['x-csrf-token'];
        } catch (e) {}
        if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

        // Tembak!
        const payload = { permissions: { IsThirdPartyAssetAllowed: true } };
        let response = await axios.patch(configUrl, payload, { headers, validateStatus: (s) => s < 500 });

        if (response.status === 200) {
            return res.json({ success: true, message: `🔥 BYPASS BERHASIL!`, statusSekarang: "✅ NYALA (True)" });
        } else {
            return res.status(400).json({ success: false, message: `Roblox Nolak: ${response.status}`, statusSekarang: "❌ MATI (False)" });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.response?.data || error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
