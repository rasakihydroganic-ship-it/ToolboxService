const express = require('express');
const axios = require('axios');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ==========================================
// ENDPOINT /debug (Buat Ngecek Status Asli)
// ==========================================
app.get('/debug', async (req, res) => {
    const { cookie, placeId } = req.query;

    if (!cookie || !placeId) {
        return res.status(400).json({ 
            error: 'Masukin Cookie dan Place ID di URL!',
            contoh: '/debug?cookie=COOKIE_LU&placeId=131527527503665'
        });
    }

    try {
        const headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
        };

        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const universeId = uniRes.data.universeId;

        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;
        const response = await axios.get(configUrl, { headers });

        const data = response.data;
        const isAktif = data.permissions?.IsThirdPartyAssetAllowed || 
                        data.settings?.permissions?.IsThirdPartyAssetAllowed || 
                        data.IsThirdPartyAssetAllowed;

        res.json({
            status_debug: "=== HASIL DEBUG STATUS ROBLOX ===",
            universe_id: universeId,
            status_di_roblox: isAktif ? "✅ BENERAN NYALA (True)" : "❌ MASIH MATI (False)",
            data_mentah_dari_roblox: data
        });

    } catch (error) {
        res.status(500).json({ 
            error: 'Gagal ngecek status.', 
            detail_error: error.response?.data || error.message 
        });
    }
});

// ==========================================
// ENDPOINT /api/custom-bypass (Buat Nembak & Info Game)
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

        // ==========================================
        // JIKA COOKIE KOSONG: TAMPILIN INFO GAME
        // ==========================================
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
                    Kunjungan: gameData.visits,
                    Deskripsi: gameData.description || "Tidak ada deskripsi"
                }
            });
        }

        // ==========================================
        // JIKA COOKIE DIISI: COBA BYPASS
        // ==========================================
        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        // 1. Cek Pemilik (Biar nggak "Not Allowed")
        try {
            const ownerRes = await axios.get(`https://apis.roblox.com/universes/v1/universes/${universeId}/creator`, { headers });
            const ownerId = ownerRes.data.creatorId;
            const myUser = await axios.get('https://users.roblox.com/v1/users/authenticated', { headers });
            const myId = myUser.data.id;

            if (ownerId.toString() !== myId.toString() && ownerRes.data.creatorType === "User") {
                return res.status(400).json({ 
                    success: false, 
                    message: `Akun ini (${myUser.data.name}) bukan pemilik game ini. Pemiliknya ID: ${ownerId}`, 
                    statusSekarang: "❌ BUKAN PEMILIK" 
                });
            }
        } catch (e) {
            console.log("Gagal cek pemilik, lanjut tembak...");
        }

        // 2. Ambil CSRF Token (Trik Pancing)
        let csrfToken = "";
        try {
            const probeRes = await axios.patch(configUrl, {}, { headers, validateStatus: (s) => s === 403 });
            if (probeRes.headers['x-csrf-token']) csrfToken = probeRes.headers['x-csrf-token'];
        } catch (e) {}

        if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

        // 3. Tembak!
        const payload = { permissions: { IsThirdPartyAssetAllowed: true } };
        let response = await axios.patch(configUrl, payload, { headers, validateStatus: (s) => s < 500 });

        if (response.status === 200) {
            // 4. Verifikasi Status Terbaru
            const cek = await axios.get(configUrl, { headers });
            const isAktif = cek.data.permissions?.IsThirdPartyAssetAllowed || cek.data.settings?.permissions?.IsThirdPartyAssetAllowed;
            
            if (isAktif) {
                return res.json({ success: true, message: `🔥 BYPASS BERHASIL!`, statusSekarang: "✅ NYALA (True)" });
            } else {
                return res.status(400).json({ success: false, message: `PATCH 200, tapi status di server masih False.`, statusSekarang: "❌ MATI (False)" });
            }
        } else {
            return res.status(400).json({ success: false, message: `Roblox Nolak: ${response.status}`, statusSekarang: "❌ MATI (False)" });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.response?.data || error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
