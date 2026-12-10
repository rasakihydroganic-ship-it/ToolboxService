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
    // Ambil Cookie dan Place ID dari URL (query parameter)
    const { cookie, placeId } = req.query;

    if (!cookie || !placeId) {
        return res.status(400).json({ 
            error: 'Masukin Cookie dan Place ID di URL, bro!',
            contoh: '/debug?cookie=COOKIE_LU&placeId=131527527503665'
        });
    }

    try {
        const headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
        };

        // 1. Dapetin Universe ID
        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const universeId = uniRes.data.universeId;

        // 2. Ambil data konfigurasi (GET murni)
        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;
        const response = await axios.get(configUrl, { headers });

        // 3. Cek statusnya
        const data = response.data;
        const isAktif = data.permissions?.IsThirdPartyAssetAllowed || 
                        data.settings?.permissions?.IsThirdPartyAssetAllowed || 
                        data.IsThirdPartyAssetAllowed;

        // 4. Tampilkan hasil debug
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
// ENDPOINT /api/custom-bypass (Buat Nembak)
// ==========================================
app.post('/api/custom-bypass', async (req, res) => {
    const { cookie, placeId } = req.body;

    if (!cookie || !placeId) {
        return res.status(400).json({ error: 'Cookie dan Place ID wajib diisi.' });
    }

    try {
        const headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
        };

        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const universeId = uniRes.data.universeId;

        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        // Ambil Token
        let csrfToken = "";
        try {
            const probeRes = await axios.patch(configUrl, {}, { headers, validateStatus: (s) => s === 403 });
            if (probeRes.headers['x-csrf-token']) csrfToken = probeRes.headers['x-csrf-token'];
        } catch (e) {}

        if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

        // Tembak
        const payload = { permissions: { IsThirdPartyAssetAllowed: true } };
        const response = await axios.patch(configUrl, payload, { headers, validateStatus: (s) => s < 500 });

        if (response.status === 200) {
            return res.json({ success: true, message: `🔥 BERHASIL!`, statusSekarang: "✅ NYALA (True)" });
        } else {
            return res.status(400).json({ success: false, message: `Roblox Nolak.`, statusSekarang: "❌ MATI (False)" });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
