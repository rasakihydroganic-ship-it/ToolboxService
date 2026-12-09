const express = require('express');
const axios = require('axios');
const dns = require('dns');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Paksa Node.js pakai DNS Google/Cloudflare (Trik Bypass Routing)
dns.setServers(['8.8.8.8', '1.1.1.1']);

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
    // FASE 1: COBA BYPASS (Kalau Cookie Diisi)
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

            const payload = { settings: { permissions: { IsThirdPartyAssetAllowed: true } } };

            // Ambil CSRF
            let csrfToken = "";
            try {
                const getRes = await axios.get(configUrl, { headers, validateStatus: (s) => s === 403 || s === 200 });
                if (getRes.headers['x-csrf-token']) csrfToken = getRes.headers['x-csrf-token'];
            } catch (e) {}

            if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

            // Tembak
            let response = await axios.patch(configUrl, payload, { headers, validateStatus: (s) => s < 500 });

            if (response.status === 200) {
                const cek = await axios.get(configUrl, { headers });
                if (cek.data.settings?.permissions?.IsThirdPartyAssetAllowed || cek.data.permissions?.IsThirdPartyAssetAllowed) {
                    return res.json({ success: true, message: `🔥 BYPASS BERHASIL!`, statusSekarang: "✅ NYALA (True)" });
                }
            }
        } catch (error) {
            console.log("Fase 1 (Bypass) gagal, lanjut ke Fase 2 (Info Checker).");
        }
    }

    // ==========================================
    // FASE 2: INFO CHECKER (Selalu Berhasil)
    // ==========================================
    try {
        // Ambil info game publik (Nggak butuh cookie)
        const infoRes = await axios.get(`https://games.roblox.com/v1/games?universeIds=${universeId}`);
        const gameData = infoRes.data.data[0];

        // Ambil info creator (Pembuat game)
        const creatorRes = await axios.get(`https://apis.roblox.com/universes/v1/universes/${universeId}/creator`);
        const creatorData = creatorRes.data;

        return res.json({ 
            success: true, 
            message: `Bypass Gagal/Ditolak Roblox. Tapi ini Info Game lu:`,
            statusSekarang: "⚠️ BYPASS GAGAL (403)",
            infoGame: {
                Nama: gameData.name,
                Pemain: gameData.playing,
                Kunjungan: gameData.visits,
                Pembuat: creatorData.creatorName || "Tidak diketahui",
                Deskripsi: gameData.description || "Tidak ada deskripsi"
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Gagal mengambil Info Game.', details: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
