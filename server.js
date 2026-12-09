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

    let universeId = placeId;
    try {
        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        universeId = uniRes.data.universeId;
    } catch (err) {
        return res.status(400).json({ error: 'Place ID tidak valid.' });
    }

    // ==========================================
    // JIKA COOKIE DIISI: PAKSA BYPASS
    // ==========================================
    if (cookie && cookie.trim() !== "") {
        try {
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

            const payload = { settings: { permissions: { IsThirdPartyAssetAllowed: true } } };

            // Tembak!
            let response = await axios.patch(configUrl, payload, { headers, validateStatus: (s) => s < 500 });

            if (response.status === 200) {
                const cek = await axios.get(configUrl, { headers });
                const isAktif = cek.data.settings?.permissions?.IsThirdPartyAssetAllowed || cek.data.permissions?.IsThirdPartyAssetAllowed;
                
                if (isAktif) {
                    return res.json({ success: true, message: `🔥 JACKPOT! BYPASS TEMBUS!`, statusSekarang: "✅ NYALA (True)" });
                } else {
                    return res.status(400).json({ success: false, message: "Format jalan, tapi Roblox ngeles (False).", statusSekarang: "❌ MATI (False)" });
                }
            } else {
                // KALAU GAGAL, TAMPILIN ERROR ASLINYA (Bukan Info Game)
                return res.status(400).json({ 
                    success: false, 
                    message: `Roblox Nolak Mentah-mentah!`, 
                    detailError: response.data,
                    statusSekarang: "❌ MATI (False)" 
                });
            }

        } catch (error) {
            return res.status(500).json({ 
                error: 'Koneksi ke Roblox Terputus.', 
                details: error.message,
                statusSekarang: "❌ MATI (False)"
            });
        }
    }

    // ==========================================
    // JIKA COOKIE KOSONG: TAMPILIN INFO GAME
    // ==========================================
    try {
        const infoRes = await axios.get(`https://games.roblox.com/v1/games?universeIds=${universeId}`);
        const gameData = infoRes.data.data[0];

        return res.json({ 
            success: true, 
            message: `Cookie kosong. Menampilkan Info Game:`,
            statusSekarang: "ℹ️ MODE INFO (Tanpa Cookie)",
            infoGame: {
                Nama: gameData.name,
                Pemain: gameData.playing,
                Kunjungan: gameData.visits,
                Deskripsi: gameData.description || "Tidak ada deskripsi"
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Gagal mengambil Info Game.', details: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
